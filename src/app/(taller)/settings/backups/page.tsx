import { currentUser } from "@/lib/auth";
import { notFound } from "next/navigation";
import { readdir, stat } from "node:fs/promises";
import path from "node:path";
import { CopyButton } from "./button";
async function size(dir: string): Promise<number> {
  const files = await readdir(dir, { withFileTypes: true });
  let n = 0;
  for (const file of files) {
    const p = path.join(dir, file.name);
    if (file.isDirectory()) n += await size(p);
    else if (file.isFile()) n += (await stat(p)).size;
  }
  return n;
}
export default async function Page() {
  if ((await currentUser()).role !== "ADMIN") notFound();
  const root = path.resolve("storage/backups");
  const list = await readdir(root, { withFileTypes: true }).catch((e) => {
    if (e.code === "ENOENT") return [];
    throw e;
  });
  return (
    <>
      <p className="eyebrow">ADMINISTRACIÓN / DATOS</p>
      <h1>Copias de seguridad</h1>
      <p className="sub">
        Guarda juntos los pedidos, movimientos, fotos y PDF emitidos.
      </p>
      <section className="paper edit">
        <CopyButton />
        <small>
          Una copia local no protege frente a la pérdida del disco. Conserva
          también una copia fuera del servidor.
        </small>
      </section>
      <section className="paper edit">
        <h2>Copias manuales</h2>
        {await Promise.all(
          list
            .filter((d) => d.isDirectory() && d.name.startsWith("copia-"))
            .sort((a, b) => b.name.localeCompare(a.name))
            .map(async (d) => {
              const p = path.join(root, d.name);
              return (
                <div className="row" key={d.name}>
                  <b>
                    {(await stat(p)).mtime.toLocaleString("es", {
                      timeZone: "America/Havana",
                    })}
                  </b>
                  <span>{((await size(p)) / 1048576).toFixed(2)} MB</span>
                </div>
              );
            }),
        )}
        {!list.length && <p>Aún no se ha creado ninguna copia.</p>}
      </section>
    </>
  );
}
