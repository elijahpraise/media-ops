import "server-only";

export const MAX_ATTEMPTS = 5;
export const LOCK_MINUTES = 15;
const TTL_SECONDS = LOCK_MINUTES * 60;

/**
 * Failed-login counter per client IP, kept in the Workers Cache API (no extra infrastructure).
 * Best-effort: the cache is per Cloudflare data centre, so it slows guessing but isn't a global
 * guarantee. If the Cache API isn't available (e.g. `next dev` under Node) it quietly does nothing.
 */
function store(): Cache | null {
  try {
    const c = (globalThis as unknown as { caches?: { default?: Cache } }).caches?.default;
    return c ?? null;
  } catch {
    return null;
  }
}

const keyFor = (ip: string) => new Request(`https://lockout.internal/login/${encodeURIComponent(ip)}`);

export async function failureCount(ip: string): Promise<number> {
  const c = store();
  if (!c) return 0;
  try {
    const hit = await c.match(keyFor(ip));
    return hit ? Number(await hit.text()) || 0 : 0;
  } catch {
    return 0;
  }
}

/** Records a failure and restarts the 15-minute window. Returns the new count. */
export async function recordFailure(ip: string): Promise<number> {
  const c = store();
  if (!c) return 0;
  const n = (await failureCount(ip)) + 1;
  try {
    await c.put(keyFor(ip), new Response(String(n), { headers: { "Cache-Control": `max-age=${TTL_SECONDS}` } }));
  } catch {
    return 0;
  }
  return n;
}

export async function clearFailures(ip: string): Promise<void> {
  const c = store();
  if (!c) return;
  try { await c.delete(keyFor(ip)); } catch {}
}
