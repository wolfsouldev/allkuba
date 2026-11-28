import { PrismaClient } from "@prisma/client";
import { hashPassword } from "better-auth/crypto";
import { randomUUID } from "node:crypto";
const db = new PrismaClient();
try {
  await db.$queryRawUnsafe("PRAGMA journal_mode=WAL");
  if (!(await db.user.count({ where: { role: "ADMIN" } }))) {
    const username = (process.env.ADMIN_USERNAME || "").toLowerCase(),
      password = process.env.ADMIN_PASSWORD || "";
    if (!/^[a-z0-9_.-]{3,30}$/.test(username) || password.length < 12)
      throw Error(
        "Define ADMIN_USERNAME y ADMIN_PASSWORD (12 caracteres como mínimo).",
      );
    const id = randomUUID();
    await db.user.create({
      data: {
        id,
        name: "Administrador",
        username,
        email: username + "@taller.invalid",
        role: "ADMIN",
        accounts: {
          create: {
            accountId: id,
            providerId: "credential",
            password: await hashPassword(password),
          },
        },
      },
    });
    console.log("Administrador creado.");
  } else console.log("Administrador existente; no se cambió la contraseña.");
} finally {
  await db.$disconnect();
}
