import { getSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { readFile } from "node:fs/promises";
import path from "node:path";
export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = (await getSession(req.headers))?.user;
  if (user?.role !== "ADMIN") return new Response(null, { status: 403 });
  const { id } = await params;
  if (!/^[a-f0-9-]{36}$/.test(id)) return new Response(null, { status: 404 });
  const d = await db.document.findUnique({ where: { id } });
  if (!d) return new Response(null, { status: 404 });
  try {
    return new Response(
      new Uint8Array(
        await readFile(path.resolve("storage/documents", id + ".pdf")),
      ),
      {
        headers: {
          "Content-Type": "application/pdf",
          "Content-Disposition": 'attachment; filename="' + d.code + '.pdf"',
          "Cache-Control": "private, no-store",
          "X-Content-Type-Options": "nosniff",
        },
      },
    );
  } catch {
    return new Response(
      "No se encontró el PDF en el almacenamiento del taller.",
      { status: 404 },
    );
  }
}
