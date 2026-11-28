"use server";
import { mkdir } from "node:fs/promises";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { currentUser } from "@/lib/auth";
import { revalidatePath } from "next/cache";
let running = false;
export async function createCopy() {
  if ((await currentUser()).role !== "ADMIN") return "Sin permiso.";
  if (running) return "Ya hay una copia en curso.";
  running = true;
  try {
    const root = path.resolve("storage/backups");
    await mkdir(root, { recursive: true });
    const target = path.join(
      root,
      "copia-" +
        new Date().toISOString().replace(/:/g, "-") +
        "-" +
        randomUUID().slice(0, 6),
    );
    await promisify(execFile)(process.execPath, [
      "scripts/backup.mjs",
      "create",
      target,
      ".",
    ]);
    revalidatePath("/settings/backups");
    return "Copia creada.";
  } catch {
    return "No se pudo completar la copia. Comprueba el almacenamiento del servidor.";
  } finally {
    running = false;
  }
}
