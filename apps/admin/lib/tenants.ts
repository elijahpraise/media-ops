import "server-only";
import { env } from "@/lib/kv";

/** Shape stored in KV — must stay in sync with TenantData in media-ops-worker/src/types.ts */
export type StoredTenant = {
  cloudName: string;
  apiKey: string;
  apiSecret: string;
  backendUrl: string;
  /** Result of the last "Test credentials" run against Cloudinary. */
  lastCheck?: { ok: boolean; at: number };
};

export type TenantStatus = "verified" | "unchecked" | "failing";

/** What the UI is allowed to see. The API secret never leaves the server. */
export type Tenant = {
  companyId: string;
  cloudName: string;
  apiKey: string;
  backendUrl: string;
  hasSecret: boolean;
  status: TenantStatus;
};

function toPublic(companyId: string, t: StoredTenant): Tenant {
  return {
    companyId,
    cloudName: t.cloudName,
    apiKey: t.apiKey,
    backendUrl: t.backendUrl,
    hasSecret: Boolean(t.apiSecret),
    status: !t.apiSecret ? "failing" : !t.lastCheck ? "unchecked" : t.lastCheck.ok ? "verified" : "failing",
  };
}

export async function getStoredTenant(companyId: string): Promise<StoredTenant | null> {
  const raw = await env().TENANTS.get(companyId);
  return raw ? (JSON.parse(raw) as StoredTenant) : null;
}

export async function listTenants(): Promise<Tenant[]> {
  const kv = env().TENANTS;
  const names: string[] = [];
  let cursor: string | undefined;
  do {
    const page = await kv.list({ cursor });
    names.push(...page.keys.map((k) => k.name));
    cursor = page.list_complete ? undefined : page.cursor;
  } while (cursor);

  const rows = await Promise.all(
    names.map(async (name) => {
      const raw = await kv.get(name);
      return raw ? toPublic(name, JSON.parse(raw) as StoredTenant) : null;
    }),
  );
  return rows.filter((r): r is Tenant => r !== null).sort((a, b) => a.cloudName.localeCompare(b.cloudName));
}

export async function putTenant(companyId: string, tenant: StoredTenant) {
  await env().TENANTS.put(companyId, JSON.stringify(tenant));
}

export async function removeTenant(companyId: string) {
  await env().TENANTS.delete(companyId);
}
