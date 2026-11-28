"use server";
import { currentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { hashPassword } from "better-auth/crypto";
import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
export async function addWorker(_: string, f: FormData) {
  if ((await currentUser()).role !== "ADMIN") return "Sin permiso.";
  const username = String(f.get("username")).trim().toLowerCase(),
    name = String(f.get("name")).trim(),
    password = String(f.get("password"));
  if (
    !/^[a-z0-9_.]{3,30}$/.test(username) ||
    !name ||
    name.length > 100 ||
    password.length < 12 ||
    password.length > 128
  )
    return "Introduce nombre, usuario (3–30 letras, números, punto o guion bajo) y contraseña de 12–128 caracteres.";
  const id = randomUUID();
  try {
    await db.user.create({
      data: {
        id,
        name,
        username,
        email: username + "@taller.invalid",
        accounts: {
          create: {
            accountId: id,
            providerId: "credential",
            password: await hashPassword(password),
          },
        },
      },
    });
    revalidatePath("/settings/users");
    return "Trabajador creado.";
  } catch {
    return "No se pudo crear el usuario. Comprueba que el nombre de usuario esté disponible.";
  }
}
