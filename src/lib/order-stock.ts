import type { Prisma } from "@prisma/client";

/** Error de existencias: su mensaje se puede mostrar tal cual al usuario. */
export class StockError extends Error {}

type Reason = {
  /** Tipo de movimiento que se registra para las salidas. */
  kind?: "ORDER" | "INVOICE";
  /** Texto del movimiento; se completa con el número de pedido. */
  reason: string;
  documentId?: string;
};

/**
 * Deja el almacén coherente con el pedido: descuenta lo que el pedido necesita y todavía no se ha
 * descontado, y devuelve lo que sobra (pedido editado a menos, cancelado). Cada ajuste queda como
 * un movimiento vinculado al pedido, así que repetir la llamada no vuelve a descontar nada.
 * Debe ejecutarse dentro de la misma transacción que guarda el pedido.
 */
export async function syncOrderStock(
  tx: Prisma.TransactionClient,
  orderNumber: number,
  actorId: string,
  { kind = "ORDER", reason, documentId }: Reason,
) {
  const order = await tx.order.findUniqueOrThrow({
    where: { number: orderNumber },
    select: {
      status: true,
      items: {
        select: {
          quantity: true,
          supplies: { select: { accessoryId: true, perUnit: true } },
        },
      },
    },
  });
  const wanted = new Map<number, number>();
  if (order.status !== "CANCELLED")
    for (const i of order.items)
      for (const s of i.supplies)
        wanted.set(
          s.accessoryId,
          (wanted.get(s.accessoryId) ?? 0) + s.perUnit * i.quantity,
        );
  const taken = new Map<number, number>();
  for (const g of await tx.inventoryMove.groupBy({
    by: ["accessoryId"],
    where: { orderNumber },
    _sum: { delta: true },
  }))
    taken.set(g.accessoryId, -(g._sum.delta ?? 0));
  for (const id of new Set([...wanted.keys(), ...taken.keys()])) {
    const delta = (wanted.get(id) ?? 0) - (taken.get(id) ?? 0);
    if (delta === 0) continue;
    const accessory = await tx.accessory.findUniqueOrThrow({
      where: { id },
      select: { name: true, stock: true },
    });
    if (delta > 0 && accessory.stock < delta)
      throw new StockError(
        `Faltan ${delta - accessory.stock} unidades de ${accessory.name} en el almacén (hay ${accessory.stock}, se necesitan ${delta}).`,
      );
    const { stock } = await tx.accessory.update({
      where: { id },
      data: { stock: { increment: -delta } },
      select: { stock: true },
    });
    await tx.inventoryMove.create({
      data: {
        accessoryId: id,
        delta: -delta,
        kind: delta > 0 ? kind : "ORDER_RETURN",
        stockAfter: stock,
        reason:
          delta > 0
            ? reason
            : order.status === "CANCELLED"
              ? `Pedido #${orderNumber} cancelado`
              : `Ajuste del pedido #${orderNumber}`,
        documentId: delta > 0 ? documentId : undefined,
        orderNumber,
        actorId,
      },
    });
  }
}
