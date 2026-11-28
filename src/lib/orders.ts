import { z } from "zod";
export const states = {
  PENDING: "Pendiente",
  IN_PRODUCTION: "Fabricación",
  READY: "Listo",
  DELIVERED: "Entregado",
  CANCELLED: "Cancelado",
} as const;
export type Status = keyof typeof states;
export const stateName = (s: string) => states[s as Status];
export const currencies = ["USD", "CUP", "EUR", "MLC"] as const;
export function minor(s: string) {
  if (!s) return null;
  const [a, b = ""] = s.replace(",", ".").split(".");
  return BigInt(a) * 100n + BigInt(b.padEnd(2, "0"));
}
export function total(
  lines: { quantity: number; unitPriceMinor: bigint | null }[],
) {
  return lines.some((x) => x.unitPriceMinor === null)
    ? null
    : lines.reduce((a, x) => a + BigInt(x.quantity) * x.unitPriceMinor!, 0n);
}
export function money(n: bigint | null, c: string): string {
  if (n !== null && n < 0n) return "−" + money(-n, c);
  return n === null
    ? "Por valorar"
    : (n / 100n).toLocaleString("es") +
        "," +
        (n % 100n).toString().padStart(2, "0") +
        " " +
        c;
}
export function today() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Havana",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}
export const orderSchema = z
  .object({
    key: z.uuid(),
    advance: z
      .string()
      .regex(/^(?:\d{1,12}(?:[.,]\d{1,2})?)?$/)
      .default(""),
    acceptCredit: z.boolean().default(false),
    method: z.enum(["Efectivo", "Transferencia", "Otra"]).default("Efectivo"),
    customerId: z.number().int().positive().nullable(),
    name: z.string().trim().max(120),
    phone: z.string().trim().max(60),
    currency: z.enum(currencies),
    installed: z.boolean().default(false),
    installationDate: z.union([z.literal(""), z.iso.date()]).optional(),
    due: z.union([z.literal(""), z.iso.date()]),
    notes: z.string().trim().max(2000),
    items: z
      .array(
        z.object({
          name: z.string().trim().min(1).max(180),
          widthMm: z
            .number()
            .int()
            .positive()
            .max(100000)
            .nullable()
            .default(null),
          heightMm: z
            .number()
            .int()
            .positive()
            .max(100000)
            .nullable()
            .default(null),
          cost: z
            .string()
            .regex(/^(?:\d{1,12}(?:[.,]\d{1,2})?)?$/)
            .default(""),
          sellerId: z.number().int().positive().nullable().default(null),
          commissionBps: z.number().int().min(0).max(10000).default(0),
          commissionKind: z.enum(["PERCENT", "FIXED", "PER_UNIT"]).default("PERCENT"),
          // Monto fijo en la moneda del pedido (solo para FIXED y PER_UNIT).
          commissionFixed: z
            .string()
            .regex(/^(?:\d{1,9}(?:[.,]\d{1,2})?)?$/)
            .default(""),
          supplies: z
            .array(
              z.object({
                accessoryId: z.number().int().positive(),
                perUnit: z.number().int().min(1).max(10000),
              }),
            )
            .max(100)
            .default([]),
          productId: z.number().int().positive().nullable().optional(),
          quantity: z.number().int().min(1).max(10000),
          price: z.string().regex(/^(?:\d{1,12}(?:[.,]\d{1,2})?)?$/),
        }),
      )
      .min(1)
      .max(100),
  })
  .refine((x) => x.customerId || x.name);
