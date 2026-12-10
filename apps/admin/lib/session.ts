import "server-only";

export const SESSION_COOKIE = "media_ops_session";
export const SESSION_TTL_SECONDS = 60 * 60 * 12; // 12 hours

const enc = new TextEncoder();

async function hmac(secret: string, data: string): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return new Uint8Array(await crypto.subtle.sign("HMAC", key, enc.encode(data)));
}

const toHex = (b: Uint8Array) => Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");

function constantTimeEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}

/** Compares two strings without leaking length or content through timing (both are HMAC'd first). */
export async function safeEqual(a: string, b: string, secret: string): Promise<boolean> {
  const [ha, hb] = await Promise.all([hmac(secret, a), hmac(secret, b)]);
  return constantTimeEqual(ha, hb);
}

const b64 = (str: string) => btoa(String.fromCharCode(...enc.encode(str))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const unb64 = (str: string) => {
  const bin = atob(str.replace(/-/g, "+").replace(/_/g, "/"));
  return new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
};

/**
 * Token format: `<base64url(exp|email)>.<hex hmac>`. Stateless, expires on its own,
 * and is invalidated for everyone if SESSION_SECRET rotates.
 */
export async function createSessionToken(secret: string, email: string): Promise<string> {
  const exp = Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS;
  const payload = b64(`${exp}|${email}`);
  return `${payload}.${toHex(await hmac(secret, `v2.${payload}`))}`;
}

/** Returns the signed-in email, or null when the token is missing, forged or expired. */
export async function verifySessionToken(token: string | undefined, secret: string): Promise<{ email: string; expiresAt: number } | null> {
  if (!token) return null;
  const [payload, sig] = token.split(".");
  if (!payload || !sig) return null;
  if (!(await safeEqual(sig, toHex(await hmac(secret, `v2.${payload}`)), secret))) return null;
  try {
    const [expStr, ...rest] = unb64(payload).split("|");
    if (Number(expStr) < Math.floor(Date.now() / 1000)) return null;
    return { email: rest.join("|") || "Admin", expiresAt: Number(expStr) * 1000 };
  } catch {
    return null;
  }
}
