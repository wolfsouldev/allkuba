"use server";
import { currentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { equivalent, figures, movementSchema } from "@/lib/ledger";
import { minor, total, today } from "@/lib/orders";
import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
class InputError extends Error {}
export async function postMovement(input: unknown) {
  const u = await currentUser();
  if (u.role !== "ADMIN") return "No tienes acceso a finanzas.";
  const parsed = movementSchema.safeParse(input);
  if (!parsed.success) return "Revisa importe, fecha, tasas y forma de pago.";
  const x = parsed.data,
    n = minor(x.amount)!;
  if (n <= 0n) return "Introduce un importe mayor que cero.";
  if (["PAYMENT", "REFUND"].includes(x.kind) && !x.order)
    return "Selecciona el pedido.";
  if (x.kind === "INCOME" && x.order)
    return "Para un ingreso de pedido utiliza Cobro de pedido.";
  try {
    await db.$transaction(async (tx) => {
      if (await tx.financialTransaction.findUnique({ where: { key: x.key } }))
        return;
      const o = x.order
        ? await tx.order.findUniqueOrThrow({
            where: { number: Number(x.order) },
            include: { items: true, movements: true },
          })
        : null;
      const baseRate = x.currency === "USD" ? "1" : x.baseRate;
      const rate = o
        ? x.currency === o.currency
          ? "1"
          : o.currency === "USD"
            ? baseRate
            : x.orderRate
        : "";
      if (o && !rate)
        throw new InputError(
          "Indica la tasa para aplicar el movimiento al pedido.",
        );
      let ord, base;
      try {
        ord = equivalent(n, rate);
        base = equivalent(n, baseRate);
      } catch (e) {
        throw new InputError((e as Error).message);
      }
      if (o?.status === "CANCELLED" && x.kind === "PAYMENT")
        throw new InputError("No se puede cobrar un pedido cancelado.");
      if (o) {
        const f = figures(o.movements, total(o.items));
        if (
          x.kind === "PAYMENT" &&
          f.balance !== null &&
          ord! > f.balance &&
          !x.confirm
        )
          throw new InputError(
            "El cobro supera el saldo. Confirma el saldo a favor antes de guardar.",
          );
        if (x.kind === "REFUND" && ord! > f.paid)
          throw new InputError(
            "La devolución supera lo cobrado en este pedido.",
          );
      }
      await tx.financialTransaction.create({
        data: {
          key: x.key,
          kind: x.kind,
          amountMinor: n,
          currency: x.currency,
          baseRate: baseRate || null,
          baseMinor: base,
          orderNumber: o?.number,
          orderRate: rate || null,
          orderMinor: ord,
          description: x.description,
          category: x.kind === "EXPENSE" ? x.category || "Otros" : "",
          method: x.method,
          day: x.day,
          userId: u.id,
        },
      });
    });
    revalidatePath("/", "layout");
    return "";
  } catch (e) {
    return e instanceof InputError
      ? e.message
      : "No se pudo guardar. Comprueba el pedido y vuelve a intentarlo.";
  }
}
export async function reverse(id: number) {
  const u = await currentUser();
  if (u.role !== "ADMIN") return "Sin permiso.";
  try {
    await db.$transaction(async (tx) => {
      const r = await tx.financialTransaction.findUniqueOrThrow({
        where: { id },
        include: { correction: true },
      });
      if (r.correction) return;
      if (r.reversalOf) throw Error();
      await tx.financialTransaction.create({
        data: {
          key: randomUUID(),
          reversalOf: id,
          kind: r.kind,
          amountMinor: -r.amountMinor,
          currency: r.currency,
          baseCurrency: r.baseCurrency,
          baseRate: r.baseRate,
          baseMinor: r.baseMinor === null ? null : -r.baseMinor,
          orderNumber: r.orderNumber,
          orderRate: r.orderRate,
          orderMinor: r.orderMinor === null ? null : -r.orderMinor,
          description: "Anulación: " + r.description,
          category: r.category,
          method: r.method,
          day: today(),
          userId: u.id,
        },
      });
    });
    revalidatePath("/", "layout");
    return "";
  } catch {
    return "No se pudo anular el movimiento.";
  }
}
