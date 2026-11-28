"use server";
import { db } from "@/lib/db";
import { currentUser } from "@/lib/auth";
import { currencies, minor } from "@/lib/orders";
import { revalidatePath } from "next/cache";
import { z } from "zod";
const schema = z.object({
  name: z.string().trim().min(1).max(100),
  description: z.string().trim().max(75),
  category: z.string().trim().max(80),
  currency: z.enum(currencies),
  price: z.string().regex(/^(?:\d{1,12}(?:[.,]\d{1,2})?)?$/),
});
const suppliesSchema = z
  .array(
    z.object({
      accessoryId: z.number().int().positive(),
      perUnit: z.number().int().min(1).max(10000),
    }),
  )
  .max(100)
  .refine((a) => new Set(a.map((s) => s.accessoryId)).size === a.length);
export async function productAction(_: string, f: FormData) {
  if ((await currentUser()).role !== "ADMIN") return "Sin permiso.";
  const x = schema.safeParse(Object.fromEntries(f));
  if (!x.success) return "Revisa el nombre y el precio (hasta dos decimales).";
  let supplies: z.infer<typeof suppliesSchema> = [];
  try {
    supplies = suppliesSchema.parse(
      JSON.parse(String(f.get("supplies") || "[]")),
    );
  } catch {
    return "Revisa los accesorios: cada uno una vez y con cantidad entre 1 y 10 000.";
  }
  const { price, ...rest } = x.data;
  const data = {
    ...rest,
    unitPriceMinor: minor(price),
    active: !f.has("archive"),
  };
  try {
    await db.$transaction(async (tx) => {
      const id = f.get("id")
        ? (
            await tx.product.update({
              where: { id: Number(f.get("id")) },
              data,
            })
          ).id
        : (await tx.product.create({ data })).id;
      // Solo es una sugerencia: los pedidos ya creados conservan sus propios accesorios.
      await tx.productSupply.deleteMany({ where: { productId: id } });
      if (supplies.length)
        await tx.productSupply.createMany({
          data: supplies.map((s) => ({ ...s, productId: id })),
        });
    });
    revalidatePath("/products");
    return "Producto guardado.";
  } catch {
    return "No se pudo guardar el producto.";
  }
}
