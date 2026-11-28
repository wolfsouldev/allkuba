import { getSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { uploadRoot } from "@/lib/files";
import path from "node:path";
import { readFile } from "node:fs/promises";
export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  if (!(await getSession(req.headers)))
    return new Response(null, { status: 401 });
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) return new Response(null, { status: 404 });
  const file = await db.attachment.findUnique({ where: { id } });
  if (!file) return new Response(null, { status: 404 });
  try {
    return new Response(
      new Uint8Array(await readFile(path.join(uploadRoot, id))),
      {
        headers: {
          "Content-Type": file.mime,
          "Content-Disposition":
            "attachment; filename*=UTF-8''" + encodeURIComponent(file.filename),
          "X-Content-Type-Options": "nosniff",
          "Cache-Control": "private, no-store",
        },
      },
    );
  } catch {
    return new Response("Archivo no disponible.", { status: 404 });
  }
}
