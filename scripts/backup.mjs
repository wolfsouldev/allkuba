// Offline restore to a NEW directory. Live copy uses SQLite's online backup, never cp of a WAL database.
import { DatabaseSync, backup } from "node:sqlite";
import { copyFile, mkdir, mkdtemp, rename, rm, stat } from "node:fs/promises";
import path from "node:path";
const [mode, source, dest] = process.argv.slice(2);
if (!["create", "restore"].includes(mode) || !source || !dest)
  throw Error(
    "Uso: node scripts/backup.mjs create <directorio-nuevo> <raíz-del-taller> | restore <copia> <directorio-nuevo>",
  );
const root = path.resolve(mode === "create" ? dest : source),
  target = path.resolve(mode === "create" ? source : dest);
const tmp = await mkdtemp(path.join(path.dirname(target), ".allkuba-"));
try {
  const src = new DatabaseSync(path.join(root, "data/taller.db"), {
    readOnly: true,
  });
  await mkdir(path.join(tmp, "data"));
  await mkdir(path.join(tmp, "storage/uploads"), { recursive: true });
  const dbPath = path.join(tmp, "data/taller.db");
  try {
    await backup(src, dbPath);
  } finally {
    src.close();
  }
  const snapshot = new DatabaseSync(dbPath, { readOnly: true });
  try {
    if (
      snapshot.prepare("PRAGMA integrity_check").get().integrity_check !==
        "ok" ||
      snapshot.prepare("PRAGMA foreign_key_check").all().length
    )
      throw Error("La verificación de integridad no pasó.");
    await mkdir(path.join(tmp, "storage/documents"), { recursive: true });
    for (const entry of snapshot.prepare("SELECT id FROM Document").iterate()) {
      if (!/^[0-9a-f-]{36}$/.test(entry.id))
        throw Error("Referencia de documento inválida.");
      const name = entry.id + ".pdf";
      await copyFile(
        path.join(root, "storage/documents", name),
        path.join(tmp, "storage/documents", name),
      );
    }
    for (const row of snapshot
      .prepare("SELECT id,size FROM Attachment")
      .iterate()) {
      if (!/^[0-9a-f-]{36}$/.test(row.id))
        throw Error("Referencia de archivo inválida.");
      const file = path.join(tmp, "storage/uploads", row.id);
      await copyFile(path.join(root, "storage/uploads", row.id), file);
      if ((await stat(file)).size !== row.size)
        throw Error("Archivo incompleto.");
    }
  } finally {
    snapshot.close();
  }
  // mkdir is exclusive; never replace a previously existing destination.
  await mkdir(target, { mode: 0o700 });
  await rename(path.join(tmp, "data"), path.join(target, "data"));
  await rename(path.join(tmp, "storage"), path.join(target, "storage"));
  console.log("Copia verificada en " + target);
} finally {
  await rm(tmp, { recursive: true, force: true });
}
