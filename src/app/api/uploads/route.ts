import { getSession, authFor } from "@/lib/auth";
import { db } from "@/lib/db";
import { detectMime, maxUpload, uploadRoot } from "@/lib/files";
import { mkdir, writeFile, unlink } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
const fail = (s: string, status: number) =>
  Response.json({ error: s }, { status });
export async function POST(req: Request) {
  const session = await getSession(req.headers);
  if (!session) return fail("Inicia sesión.", 401);
  if (req.headers.get("origin") !== authFor(req.headers).options.baseURL)
    return fail("Origen no permitido.", 403);
  const q = new URL(req.url).searchParams,
    n = Number(q.get("order")),
    filename = (q.get("name") || "Archivo").slice(0, 160);
  if (
    !Number.isSafeInteger(n) ||
    n < 1 ||
    !(await db.order.findUnique({
      where: { number: n },
      select: { number: true },
    }))
  )
    return fail("No se encontró el pedido.", 404);
  const reader = req.body?.getReader();
  if (!reader) return fail("Selecciona un archivo.", 400);
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const part = await reader.read();
    if (part.done) break;
    size += part.value.length;
    if (size > maxUpload) {
      await reader.cancel();
      return fail("El límite por archivo es de 8 MB.", 413);
    }
    chunks.push(part.value);
  }
  const bytes = Buffer.concat(chunks),
    mime = detectMime(bytes);
  if (!mime) return fail("Utiliza una imagen JPG, PNG, WebP o un PDF.", 415);
  const id = randomUUID(),
    file = path.join(uploadRoot, id);
  try {
    await mkdir(uploadRoot, { recursive: true });
    await writeFile(file, bytes, { flag: "wx", mode: 0o600 });
    try {
      await db.attachment.create({
        data: {
          id,
          orderNumber: n,
          filename,
          mime,
          size,
          userId: session.user.id,
        },
      });
    } catch (e) {
      await unlink(file);
      throw e;
    }
    return Response.json({ ok: true });
  } catch {
    return fail("No se pudo guardar el archivo.", 500);
  }
}
