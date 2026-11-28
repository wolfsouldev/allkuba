import { money } from "./orders";

/** Formas de calcular la comisión de un vendedor. */
export const commissionKinds = {
  PERCENT: "Porcentaje sobre la venta",
  FIXED: "Monto fijo por partida",
  PER_UNIT: "Monto fijo por unidad",
} as const;
export type CommissionKind = keyof typeof commissionKinds;
export const isCommissionKind = (v: unknown): v is CommissionKind =>
  typeof v === "string" && Object.hasOwn(commissionKinds, v);

export type Commission = {
  kind: CommissionKind;
  /** Puntos básicos (10000 = 100 %); solo aplica al porcentaje. */
  bps: number;
  /** Importe en la unidad menor de la moneda del pedido (céntimos); solo aplica a los montos fijos. */
  minor: bigint;
};

/**
 * Comisión de una partida. El porcentaje necesita la venta (devuelve null si aún no hay precio);
 * los montos fijos no dependen del precio. Se redondea al céntimo, mitad hacia arriba.
 */
export function commissionFee(
  c: Commission,
  sale: bigint | null,
  quantity: number,
): bigint | null {
  if (c.kind === "FIXED") return c.minor;
  if (c.kind === "PER_UNIT") return c.minor * BigInt(quantity);
  return sale === null ? null : (sale * BigInt(c.bps) + 5000n) / 10000n;
}

/** Descripción corta: "5 %", "20,00 USD por partida" o "3,50 USD por unidad". */
export function commissionLabel(c: Commission, currency: string) {
  if (c.kind === "PERCENT") return `${c.bps / 100} %`;
  return `${money(c.minor, currency)} por ${c.kind === "FIXED" ? "partida" : "unidad"}`;
}

/** Texto de la comisión habitual de un vendedor (sin moneda: se aplica a la del pedido). */
export function commissionSummary(c: Commission) {
  if (c.kind === "PERCENT") return `${c.bps / 100} %`;
  const n = c.minor;
  const amount = `${(n / 100n).toLocaleString("es")},${(n % 100n).toString().padStart(2, "0")}`;
  return `${amount} por ${c.kind === "FIXED" ? "partida" : "unidad"}`;
}

/** Lee la fila de base de datos (vendedor o partida) como Commission. */
export const commissionOf = (row: {
  commissionKind: string;
  commissionBps?: number;
  bps?: number;
  commissionMinor: bigint;
}): Commission => ({
  kind: isCommissionKind(row.commissionKind) ? row.commissionKind : "PERCENT",
  bps: row.commissionBps ?? row.bps ?? 0,
  minor: row.commissionMinor,
});
