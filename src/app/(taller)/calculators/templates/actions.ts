"use server";
import { db } from "@/lib/db";
import { currentUser } from "@/lib/auth";
import { templateSchema, cutList } from "@/lib/cuts";
import { revalidatePath } from "next/cache";
export async function saveTemplate(id: number | null, input: unknown) {
  if ((await currentUser()).role !== "ADMIN") return "Sin permiso.";
  const result = templateSchema.safeParse(input);
  if (!result.success)
    return "Revisa el nombre, los perfiles, las cantidades y las medidas de las piezas.";
  const { name, parts, verified } = result.data;
  try {
    if (id)
      await db.manufacturingTemplate.update({
        where: { id },
        data: { name, verified, parts: { deleteMany: {}, create: parts } },
      });
    else
      await db.manufacturingTemplate.create({
        data: { name, verified, parts: { create: parts } },
      });
    revalidatePath("/calculators/templates");
    return "Plantilla guardada.";
  } catch {
    return "No se pudo guardar la plantilla.";
  }
}
export async function saveCut(
  id: number,
  width: number,
  height: number,
  orderNumber: number | null,
) {
  const u = await currentUser(),
    t = await db.manufacturingTemplate.findUnique({
      where: { id },
      include: { parts: true },
    });
  if (!t?.verified) return "La plantilla debe estar comprobada por el taller.";
  try {
    const lines = cutList(t.parts, width, height);
    await db.calculation.create({
      data: {
        userId: u.id,
        orderNumber,
        note: [t.name + " · " + width + " × " + height + " mm", ...lines].join(
          "\n",
        ),
      },
    });
    revalidatePath("/", "layout");
    return "Lista de piezas guardada.";
  } catch {
    return "Revisa las dimensiones y el pedido.";
  }
}
