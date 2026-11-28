export const manualMoves = {
  ENTRY: { label: "Entrada / reposición", sign: 1 },
  RETURN: { label: "Devolución al almacén", sign: 1 },
  LOSS: { label: "Pérdida", sign: -1 },
  WRITE_OFF: { label: "Baja por daño o descarte", sign: -1 },
  ADJUST_IN: { label: "Ajuste de conteo (+)", sign: 1 },
  ADJUST_OUT: { label: "Ajuste de conteo (−)", sign: -1 },
} as const;
export type ManualMoveKind = keyof typeof manualMoves;
export function moveLabel(kind: string) {
  if (Object.hasOwn(manualMoves, kind))
    return manualMoves[kind as ManualMoveKind].label;
  return (
    (
      {
        INITIAL: "Existencias iniciales",
        INVOICE: "Salida por factura",
        ORDER: "Salida por pedido",
        ORDER_RETURN: "Devolución por pedido",
        LEGACY: "Movimiento anterior",
      } as Record<string, string>
    )[kind] ?? "Movimiento anterior"
  );
}

export function hasStockAlert(accessory: {
  stock: number;
  stockAlertAt: number | null;
}) {
  return (
    accessory.stockAlertAt !== null && accessory.stock <= accessory.stockAlertAt
  );
}
