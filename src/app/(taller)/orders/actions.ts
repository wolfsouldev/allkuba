"use server";
import { db } from "@/lib/db";
import { currentUser } from "@/lib/auth";
import { orderSchema, minor, states, total, today } from "@/lib/orders";
import { syncOrderStock, StockError } from "@/lib/order-stock";
import { revalidatePath } from "next/cache";
import { z } from "zod";

export async function createOrderSeller(form: FormData) {
  if ((await currentUser()).role !== "ADMIN")
    return { error: "No tienes permiso para crear vendedores." };
  const parsed = z.object({
    name: z.string().trim().min(1).max(100),
    contact: z.string().trim().max(120),
    kind: z.enum(["PERCENT", "FIXED", "PER_UNIT"]).default("PERCENT"),
    pct: z.string().regex(/^(?:\d{1,3}(?:[.,]\d{1,2})?)?$/).default(""),
    fixed: z.string().regex(/^(?:\d{1,9}(?:[.,]\d{1,2})?)?$/).default(""),
  }).safeParse(Object.fromEntries(form));
  if (!parsed.success)
    return { error: "Revisa el nombre, el contacto y la comisión." };
  const {name, contact, kind, pct, fixed} = parsed.data;
  const bps = kind === "PERCENT" ? Number(minor(pct || "0")) : 0;
  const commissionMinor = kind === "PERCENT" ? 0n : (minor(fixed || "0") ?? 0n);
  if (bps > 10000) return { error: "La comisión no puede superar el 100 %." };
  try {
    const seller = await db.seller.create({
      data: {name, contact, bps, commissionKind: kind, commissionMinor},
    });
    revalidatePath("/sellers");
    return {
      seller: {
        id: seller.id,
        name: seller.name,
        bps: seller.bps,
        active: seller.active,
        kind,
        fixed: fixed ? String(commissionMinor / 100n) + "." + String(commissionMinor % 100n).padStart(2, "0") : "",
      },
    };
  } catch {
    return { error: "No se pudo crear el vendedor. Inténtalo de nuevo." };
  }
}
type Item = import("zod").infer<typeof orderSchema>["items"][number];
function lineData(
  i: Item,
  admin: boolean,
  old?: {
    unitCostMinor: bigint | null;
    sellerId: number | null;
    commissionBps: number;
    commissionKind: string;
    commissionMinor: bigint;
  },
) {
  return {
    name: i.name,
    quantity: i.quantity,
    unitPriceMinor: minor(i.price),
    productId: i.productId,
    widthMm: i.widthMm,
    heightMm: i.heightMm,
    unitCostMinor: admin ? minor(i.cost) : (old?.unitCostMinor ?? null),
    sellerId: admin ? i.sellerId : (old?.sellerId ?? null),
    commissionBps: admin
      ? i.sellerId && i.commissionKind === "PERCENT"
        ? i.commissionBps
        : 0
      : (old?.commissionBps ?? 0),
    commissionKind: admin
      ? i.sellerId
        ? i.commissionKind
        : "PERCENT"
      : (old?.commissionKind ?? "PERCENT"),
    commissionMinor: admin
      ? i.sellerId && i.commissionKind !== "PERCENT"
        ? (minor(i.commissionFixed) ?? 0n)
        : 0n
      : (old?.commissionMinor ?? 0n),
    supplies: {
      create: i.supplies.map((a) => ({
        accessoryId: a.accessoryId,
        perUnit: a.perUnit,
      })),
    },
  };
}
export async function saveOrder(input: unknown) {
  const user = await currentUser();
  const checked = orderSchema.safeParse(input);
  if (!checked.success)
    return { error: "Revisa el cliente, las líneas, los precios y la fecha." };
  const x = checked.data;
  const advance = minor(x.advance),
    sale = total(
      x.items.map((i) => ({
        quantity: i.quantity,
        unitPriceMinor: minor(i.price),
      })),
    );
  if (advance !== null && (user.role !== "ADMIN" || advance <= 0n))
    return {
      error:
        "El anticipo debe ser mayor que cero y registrarlo un administrador.",
    };
  if (advance !== null && sale !== null && advance > sale && !x.acceptCredit)
    return { error: "El anticipo supera el total. Confirma el saldo a favor." };
  try {
    const r = await db.$transaction(async (tx) => {
      const existing = await tx.order.findUnique({
        where: { requestKey: x.key },
      });
      if (existing) return existing;
      const created = await tx.order.create({
        data: {
          requestKey: x.key,
          movements:
            advance !== null
              ? {
                  create: {
                    key: x.key,
                    kind: "PAYMENT",
                    amountMinor: advance,
                    currency: x.currency,
                    baseRate: x.currency === "USD" ? "1" : null,
                    baseMinor: x.currency === "USD" ? advance : null,
                    orderRate: "1",
                    orderMinor: advance,
                    description: "Anticipo inicial",
                    category: "",
                    method: x.method,
                    day: today(),
                    userId: user.id,
                  },
                }
              : undefined,
          customer: x.customerId
            ? { connect: { id: x.customerId } }
            : { create: { name: x.name, phone: x.phone || null } },
          currency: x.currency,
          installationDate: x.installationDate || null,
          installed: x.installed,
          due: x.due || null,
          notes: x.notes || null,
          items: {
            create: x.items.map((i) => lineData(i, user.role === "ADMIN")),
          },
          history: { create: { userId: user.id, status: "PENDING" } },
        },
      });
      // Los accesorios salen del almacén al guardar el pedido.
      await syncOrderStock(tx, created.number, user.id, {
        reason: `Pedido #${created.number}`,
      });
      return created;
    });
    revalidatePath("/", "layout");
    return { number: r.number };
  } catch (e) {
    if (e instanceof StockError) return { error: e.message };
    console.error(
      "Error al crear pedido",
      e instanceof Error ? e.name : "desconocido",
    );
    return { error: "No se pudo guardar el pedido. Tus datos siguen aquí." };
  }
}
export async function changeStatus(number: number, status: string) {
  const user = await currentUser();
  if (
    !Object.hasOwn(states, status) ||
    (status === "CANCELLED" && user.role !== "ADMIN")
  )
    return "No tienes permiso para ese cambio.";
  try {
    await db.$transaction(async (tx) => {
      const r = await tx.order.findUniqueOrThrow({ where: { number } });
      if (r.status === "CANCELLED" && user.role !== "ADMIN") throw Error();
      if (
        status === "CANCELLED" &&
        (await tx.document.findFirst({
          where: { orderNumber: number, kind: "FAC" },
        }))
      )
        return Promise.reject(new Error());
      if (r.status !== status)
        await tx.order.update({
          where: { number },
          data: { status, history: { create: { status, userId: user.id } } },
        });
      // Cancelar devuelve los accesorios; reabrir un pedido cancelado los vuelve a descontar.
      if (status === "CANCELLED" || r.status === "CANCELLED")
        await syncOrderStock(tx, number, user.id, {
          reason: `Pedido #${number} reabierto`,
        });
    });
    revalidatePath("/", "layout");
    return "";
  } catch (e) {
    if (e instanceof StockError) return e.message;
    return "No se pudo cambiar el estado.";
  }
}
export async function editOrder(
  number: number,
  revision: number,
  input: unknown,
) {
  const user = await currentUser();
  const checked = orderSchema.safeParse(input);
  if (!checked.success) return { error: "Revisa los campos antes de guardar." };
  const x = checked.data;
  try {
    await db.$transaction(async (tx) => {
      const r = await tx.order.findUniqueOrThrow({
        where: { number },
        include: { items: { orderBy: { id: "asc" } } },
      });
      if (
        await tx.document.findFirst({
          where: { orderNumber: number, kind: "FAC" },
        })
      )
        throw Error();
      if (r.revision !== revision || r.status === "CANCELLED") throw Error();
      if (
        r.currency !== x.currency &&
        (await tx.financialTransaction.count({
          where: { orderNumber: number },
        }))
      )
        throw Error();
      if (
        user.role !== "ADMIN" &&
        (r.currency !== x.currency ||
          r.items.length !== x.items.length ||
          r.items.some(
            (i, n) =>
              i.quantity !== x.items[n].quantity ||
              i.unitPriceMinor !== minor(x.items[n].price) ||
              i.productId !== (x.items[n].productId ?? null),
          ))
      )
        throw Error();
      await tx.order.update({
        where: { number, revision },
        data: {
          revision: { increment: 1 },
          due: x.due || null,
          installationDate: x.installationDate || null,
          installed: x.installed,
          notes: x.notes || null,
          currency: x.currency,
          items: {
            deleteMany: {},
            create: x.items.map((i, n) =>
              lineData(i, user.role === "ADMIN", r.items[n]),
            ),
          },
        },
      });
      // Descuenta o devuelve solo la diferencia respecto a lo ya descontado.
      await syncOrderStock(tx, number, user.id, {
        reason: `Ajuste del pedido #${number}`,
      });
    });
    revalidatePath("/", "layout");
    return { number };
  } catch (e) {
    if (e instanceof StockError) return { error: e.message };
    return {
      error:
        "No se pudo editar. Comprueba los permisos o vuelve a abrir el pedido para ver los cambios recientes.",
    };
  }
}
