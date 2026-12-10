import { getCloudflareContext } from "@opennextjs/cloudflare";

export function env() {
  return getCloudflareContext().env;
}

export function workerHost(): string | undefined {
  try { return new URL(env().WORKER_URL).host; } catch { return undefined; }
}
