"use server";
import { db } from "@/lib/db";
import { currentUser } from "@/lib/auth";
import { z } from "zod";
import { revalidatePath } from "next/cache";
export async function saveCustomer(_: string, f: FormData) {
  await currentUser();
  const x = z
    .object({
      name: z.string().trim().min(1).max(120),
      phone: z.string().trim().max(60),
      address: z.string().trim().max(300),
      notes: z.string().trim().max(1200),
    })
    .safeParse(Object.fromEntries(f));
  if (!x.success)
    return "Revisa el nombre y la longitud de los datos de contacto.";
  try {
    if (f.get("id"))
      await db.customer.update({
        where: { id: Number(f.get("id")) },
        data: x.data,
      });
    else await db.customer.create({ data: x.data });
    revalidatePath("/", "layout");
    return "Cliente guardado.";
  } catch {
    return "No se pudo guardar el cliente.";
  }
}
