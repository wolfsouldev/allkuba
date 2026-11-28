import { getSession, authFor } from "@/lib/auth";
// Only the two browser operations used by this private application are exposed.
export async function POST(req: Request) {
  const path = new URL(req.url).pathname;
  return ["/api/auth/sign-in/username", "/api/auth/sign-out"].includes(path)
    ? authFor(req.headers).handler(req)
    : new Response(null, { status: 404 });
}
export async function GET(req: Request) {
  if (new URL(req.url).pathname !== "/api/auth/get-session")
    return new Response(null, { status: 404 });
  const session = await getSession(req.headers);
  return Response.json(session ? { user: { id: session.user.id } } : null, {
    headers: { "Cache-Control": "private, no-store" },
  });
}
