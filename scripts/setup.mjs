import { randomBytes } from "node:crypto";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { spawnSync } from "node:child_process";
await mkdir("data", { recursive: true });
try {
  const example = await readFile(".env.example", "utf8");
  await writeFile(
    ".env",
    example
      .replace('SECRET=""', 'SECRET="' + randomBytes(40).toString("hex") + '"')
      .replace(
        'PASSWORD=""',
        'PASSWORD="' + randomBytes(18).toString("base64url") + '"',
      ),
    { flag: "wx", mode: 0o600 },
  );
  console.log(
    "Configuración local creada. Consulta ADMIN_USERNAME y ADMIN_PASSWORD en .env.",
  );
} catch (e) {
  if (e.code !== "EEXIST") throw e;
}
process.loadEnvFile(".env");
if (
  !process.env.BETTER_AUTH_SECRET ||
  process.env.BETTER_AUTH_SECRET.length < 32
)
  throw Error(
    "Configura BETTER_AUTH_SECRET con al menos 32 caracteres aleatorios en .env.",
  );
for (const [cmd, args] of [
  ["node_modules/.bin/prisma", ["generate"]],
  ["node_modules/.bin/prisma", ["migrate", "deploy"]],
  [process.execPath, ["scripts/admin.mjs"]],
]) {
  const p = spawnSync(cmd, args, { stdio: "inherit" });
  if (p.status !== 0) process.exit(p.status || 1);
}
