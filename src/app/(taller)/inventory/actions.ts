"use server";
import { currentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { revalidatePath } from "next/cache";
import { manualMoves, type ManualMoveKind } from "@/lib/inventory";
import { z } from "zod";
function parseStockAlert(raw: FormDataEntryValue | null) {
  if (raw === null || raw === "") return null;
  if (
    typeof raw !== "string" ||
    !/^\d{1,7}$/.test(raw) ||
    Number(raw) > 1000000
  )
    return undefined;
  return Number(raw);
}
export async function manage(_: string, f: FormData) {
  const u = await currentUser();
  if (u.role !== "ADMIN") return "No tienes permiso.";
  const op = f.get("op"),
    id = Number(f.get("id")),
    name = String(f.get("name") ?? "").trim(),
    qty = Number(f.get("qty"));
  try {
    if (op === "new") {
      if (!name || name.length > 100)
        return "Indica un nombre de hasta 100 caracteres.";
      if (!Number.isSafeInteger(qty) || qty < 0 || qty > 1000000)
        return "Escribe una cantidad inicial válida.";
      const stockAlertAt = parseStockAlert(f.get("stockAlertAt"));
      if (stockAlertAt === undefined)
        return "El mínimo debe ser un entero de 0 a 1 000 000.";
      await db.$transaction(async (tx) => {
        const asset = await tx.accessory.create({
          data: { name, stock: qty, stockAlertAt },
        });
        if (qty)
          await tx.inventoryMove.create({
            data: {
              accessoryId: asset.id,
              delta: qty,
              kind: "INITIAL",
              stockAfter: qty,
              reason: "Existencias iniciales",
              actorId: u.id,
            },
          });
      });
    } else if (op === "stock-alert") {
      if (!Number.isSafeInteger(id) || id < 1) return "Accesorio no válido.";
      const stockAlertAt = parseStockAlert(f.get("stockAlertAt"));
      if (stockAlertAt === undefined)
        return "El mínimo debe ser un entero de 0 a 1 000 000.";
      const result = await db.accessory.updateMany({
        where: { id },
        data: { stockAlertAt },
      });
      if (result.count !== 1) return "Ya no existe ese accesorio.";
    } else if (op === "movement") {
      const kind = String(f.get("kind") ?? "");
      const reason = String(f.get("reason") ?? "").trim();
      const requestKey = z.uuid().safeParse(f.get("requestKey"));
      if (
        !Number.isSafeInteger(id) ||
        id < 1 ||
        !Object.hasOwn(manualMoves, kind) ||
        !requestKey.success
      )
        return "Movimiento no válido.";
      if (!Number.isSafeInteger(qty) || qty < 1 || qty > 1000000)
        return "Indica una cantidad entera de 1 a 1 000 000 unidades.";
      if (!reason || reason.length > 200)
        return "Indica el motivo (máximo 200 caracteres).";
      const delta = qty * manualMoves[kind as ManualMoveKind].sign;
      const result = await db.$transaction(async (tx) => {
        const prior = await tx.inventoryMove.findUnique({
          where: { requestKey: requestKey.data },
        });
        if (prior)
          return prior.actorId === u.id &&
            prior.accessoryId === id &&
            prior.delta === delta &&
            prior.kind === kind &&
            prior.reason === reason
            ? ""
            : "Este intento ya quedó registrado con otros datos. Cierra y vuelve a abrir el formulario antes de registrar otro.";
        const saved = await tx.accessory.updateMany({
          where: {
            id,
            stock: {
              gte: Math.max(0, -delta),
              lte: 2147483647 - Math.max(0, delta),
            },
          },
          data: { stock: { increment: delta } },
        });
        const asset = await tx.accessory.findUnique({
          where: { id },
          select: { stock: true },
        });
        if (!asset) return "Ya no existe ese accesorio.";
        if (saved.count !== 1)
          return delta < 0
            ? `Solo hay ${asset.stock} unidades disponibles. No se registró la salida.`
            : "La entrada supera el límite de existencias.";
        await tx.inventoryMove.create({
          data: {
            accessoryId: id,
            delta,
            kind,
            stockAfter: asset.stock,
            reason,
            actorId: u.id,
            requestKey: requestKey.data,
          },
        });
        return "";
      });
      if (result) return result;
    } else if (op === "seller") {
      const data = z
        .object({
          name: z.string().min(1).max(100),
          contact: z.string().max(120),
          bps: z.number().int().min(0).max(10000),
          commissionKind: z.enum(["PERCENT", "FIXED", "PER_UNIT"]),
          commissionMinor: z.bigint().min(0n).max(100000000000n),
        })
        .parse({
          name,
          contact: String(f.get("contact") || ""),
          commissionKind: String(f.get("kind") || "PERCENT"),
          // Solo se guarda el dato que corresponde al tipo elegido.
          bps:
            (f.get("kind") || "PERCENT") === "PERCENT"
              ? Math.round(Number(f.get("pct") || 0) * 100)
              : 0,
          commissionMinor:
            (f.get("kind") || "PERCENT") === "PERCENT"
              ? 0n
              : BigInt(Math.round(Number(String(f.get("fixed") || "0").replace(",", ".")) * 100)),
        });
      if (id)
        await db.seller.update({
          where: { id },
          data: { ...data, active: f.has("active") },
        });
      else await db.seller.create({ data });
    } else if (op === "removeSeller") {
      if (await db.orderItem.count({ where: { sellerId: id } })) {
        await db.seller.update({ where: { id }, data: { active: false } });
      } else await db.seller.delete({ where: { id } });
    } else return "Acción no válida.";
    revalidatePath("/", "layout");
    return "Guardado.";
  } catch {
    return "No se pudo guardar. Revisa los campos, el nombre duplicado o las existencias disponibles.";
  }
}
