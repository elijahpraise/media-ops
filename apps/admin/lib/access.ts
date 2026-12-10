import "server-only";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { createRemoteJWKSet, jwtVerify } from "jose";
import { env } from "@/lib/kv";
import { SESSION_COOKIE, verifySessionToken } from "@/lib/session";

const jwksCache = new Map<string, ReturnType<typeof createRemoteJWKSet>>();

/**
 * Authenticates the request. Call from every server component page and every server action.
 *
 * 1. Cloudflare Access, if CF_ACCESS_TEAM_DOMAIN + CF_ACCESS_AUD are set.
 * 2. Otherwise password login (ADMIN_PASSWORD + SESSION_SECRET secrets) via a signed session cookie.
 * 3. Otherwise fail closed — except under `next dev`, where it's open so the UI can be developed.
 */
export type AuthMethod = "access" | "password" | "dev";
export type User = { email: string; method: AuthMethod; expiresAt?: number };

export async function requireUser(): Promise<User> {
  const h = await headers(); // reading headers first opts the caller into dynamic rendering
  const { CF_ACCESS_TEAM_DOMAIN: team, CF_ACCESS_AUD: aud, ADMIN_PASSWORD, SESSION_SECRET } = env();

  if (team && aud) {
    const token = h.get("cf-access-jwt-assertion");
    if (!token) throw new Error("Unauthorized");

    let jwks = jwksCache.get(team);
    if (!jwks) {
      jwks = createRemoteJWKSet(new URL(`https://${team}/cdn-cgi/access/certs`));
      jwksCache.set(team, jwks);
    }
    const { payload } = await jwtVerify(token, jwks, { issuer: `https://${team}`, audience: aud });
    return { email: String(payload.email ?? "unknown"), method: "access", expiresAt: payload.exp ? payload.exp * 1000 : undefined };
  }

  if (ADMIN_PASSWORD && SESSION_SECRET) {
    const token = (await cookies()).get(SESSION_COOKIE)?.value;
    const session = await verifySessionToken(token, SESSION_SECRET);
    if (session) return { ...session, method: "password" };
    redirect("/login");
  }

  if (process.env.NODE_ENV === "development") return { email: "dev@localhost", method: "dev" };
  throw new Error("Authentication is not configured: set ADMIN_PASSWORD and SESSION_SECRET (or Cloudflare Access vars).");
}
