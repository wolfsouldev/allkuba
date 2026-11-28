import { z } from "zod";
export const partSchema = z.object({
  name: z.string().trim().min(1).max(100),
  ref: z.string().trim().min(1).max(80),
  axis: z.enum(["Ancho", "Alto"]),
  quantity: z.coerce.number().int().min(1).max(100),
  divisor: z.coerce.number().int().min(1).max(100),
  adjustment: z.coerce.number().min(-10000).max(10000),
  bar: z.coerce.number().positive().max(50000),
  kerf: z.coerce.number().min(0).max(50),
});
export const templateSchema = z.object({
  name: z.string().trim().min(1).max(100),
  parts: z.array(partSchema).min(1).max(40),
  verified: z.boolean(),
});
type Part = {
  name: string;
  ref: string;
  axis: string;
  quantity: number;
  divisor: number;
  adjustment: number;
  bar: number;
  kerf: number;
};
export function cutList(parts: Part[], width: number, height: number) {
  if (
    !Number.isFinite(width) ||
    !Number.isFinite(height) ||
    width <= 0 ||
    height <= 0 ||
    width > 50000 ||
    height > 50000
  )
    throw Error("Indica ancho y alto válidos en milímetros.");
  return parts.map((p) => {
    const length =
      (p.axis === "Ancho" ? width : height) / p.divisor + p.adjustment;
    if (length <= 0 || length > p.bar)
      throw Error(
        "La pieza «" +
          p.name +
          "» no cabe en el largo comercial con estas medidas.",
      );
    return (
      p.quantity +
      " × " +
      p.name +
      " · " +
      p.ref +
      " · " +
      length.toLocaleString("es", { maximumFractionDigits: 3 }) +
      " mm cada una (barra " +
      p.bar +
      " mm; corte " +
      p.kerf +
      " mm)"
    );
  });
}
