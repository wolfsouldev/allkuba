import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { username } from "better-auth/plugins";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { db } from "./db";
const createAuth = (baseURL?: string) =>
  betterAuth({
    baseURL,
    // ngrok assigns changing hostnames; trust HTTPS origins within its free
    // tunnel domains so the tunnel URL does not need to be copied into .env.
    trustedOrigins: [
      "https://*.ngrok-free.app",
      "https://*.ngrok-free.dev",
      ...(baseURL ? [baseURL] : []),
    ],
    database: prismaAdapter(db, { provider: "sqlite" }),
    emailAndPassword: { enabled: true, disableSignUp: true },
    plugins: [username()],
    rateLimit: { enabled: true },
    user: {
      additionalFields: {
        role: { type: "string", defaultValue: "WORKER", input: false },
      },
    },
  });
const configuredOrigin = process.env.BETTER_AUTH_URL
  ? new URL(process.env.BETTER_AUTH_URL)
  : undefined;
const primary = createAuth(configuredOrigin?.origin);
const loopback = new Map<string, ReturnType<typeof createAuth>>();
for (const port of (process.env.ALLKUBA_LOCAL_AUTH_PORTS ?? "").split(",")) {
  if (!/^\d{1,5}$/.test(port) || Number(port) < 1 || Number(port) > 65535)
    continue;
  for (const hostname of ["localhost", "127.0.0.1", "[::1]"]) {
    const url = new URL(`http://${hostname}:${port}`);
    if (url.origin !== configuredOrigin?.origin)
      loopback.set(url.host, createAuth(url.origin));
  }
}

export function authFor(requestHeaders: Headers) {
  // ngrok terminates TLS and forwards to the local HTTP server. Prefer its
  // public origin when present; direct local access uses the explicit loopback
  // instance configured by ALLKUBA_LOCAL_AUTH_PORTS.
  const forwardedHost = requestHeaders.get("x-forwarded-host");
  const forwardedProto = requestHeaders.get("x-forwarded-proto");
  if (
    configuredOrigin?.protocol === "https" &&
    forwardedHost?.split(",", 1)[0].trim() === configuredOrigin.host &&
    forwardedProto?.split(",", 1)[0].trim() === "https"
  )
    return primary;
  return loopback.get(requestHeaders.get("host") ?? "") ?? primary;
}
export async function getSession(requestHeaders: Headers) {
  return authFor(requestHeaders).api.getSession({ headers: requestHeaders });
}

export const currentUser = cache(async () => {
  const s = await getSession(await headers());
  if (!s) redirect("/login");
  return s.user;
});
