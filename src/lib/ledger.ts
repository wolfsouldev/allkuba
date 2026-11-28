import { z } from "zod";
import { currencies } from "./orders";
export const kinds = {
  PAYMENT: "Cobro de pedido",
  INCOME: "Otro ingreso",
  EXPENSE: "Gasto o compra",
  REFUND: "Devolución de cobro",
};
export const cats = [
  "Aluminio",
  "Cristal",
  "Accesorios",
  "Herramientas",
  "Transporte",
  "Instalación",
  "Mano de obra",
  "Electricidad",
  "Mantenimiento",
  "Alquiler",
  "Otros",
];
const rate = z.string().regex(/^(?:\d{1,8}(?:[.,]\d{1,8})?)?$/);
export const movementSchema = z.object({
  key: z.uuid(),
  kind: z.enum(["PAYMENT", "INCOME", "EXPENSE", "REFUND"]),
  amount: z.string().regex(/^\d{1,12}(?:[.,]\d{1,2})?$/),
  currency: z.enum(currencies),
  order: z.string().regex(/^\d{0,9}$/),
  baseRate: rate,
  orderRate: rate,
  description: z.string().trim().max(240),
  category: z.string().trim().max(80),
  method: z.enum(["Efectivo", "Transferencia", "Otra"]),
  day: z.iso.date(),
  confirm: z.boolean(),
});
// Units of original currency per ONE target unit. Round once to target cents, half up.
export function equivalent(amount: bigint, rate: string) {
  if (!rate) return null;
  const [whole, frac = ""] = rate.replace(",", ".").split("."),
    den = BigInt(whole + frac);
  if (den <= 0n) throw Error("La tasa debe ser mayor que cero.");
  const n = (amount * 10n ** BigInt(frac.length) * 2n + den) / (den * 2n);
  if (n === 0n || n > 9223372036854775807n)
    throw Error("La equivalencia queda fuera del rango registrable.");
  return n;
}
export function figures(
  rows: { kind: string; orderMinor: bigint | null }[],
  sale: bigint | null,
) {
  let paid = 0n,
    cost = 0n;
  for (const x of rows) {
    const n = x.orderMinor ?? 0n;
    if (x.kind === "PAYMENT") paid += n;
    if (x.kind === "REFUND") paid -= n;
    if (x.kind === "EXPENSE") cost += n;
  }
  return {
    paid,
    cost,
    balance: sale === null ? null : sale - paid,
    profit: sale === null ? null : sale - cost,
    cash: paid - cost,
  };
}
