export type TenantValues = {
  companyId: string;
  cloudName: string;
  apiKey: string;
  apiSecret: string;
  backendUrl: string;
};

export type FieldErrors = Partial<Record<keyof TenantValues, string>>;

/**
 * Client-side checks (the server re-validates). `initial` lets legacy values that were
 * already stored pass until the user edits them, so an old tenant can still be saved.
 */
export function validateTenant(v: TenantValues, opts: { editing: boolean; initial: TenantValues }): FieldErrors {
  const e: FieldErrors = {};
  if (!opts.editing) {
    if (!/^[A-Za-z0-9_-]{1,128}$/.test(v.companyId.trim())) e.companyId = "Letters, numbers, - and _ only. Generate a UUID if unsure.";
  }
  const cloud = v.cloudName.trim();
  if (!cloud) e.cloudName = "Enter the cloud name from your Cloudinary dashboard.";
  else if (cloud !== opts.initial.cloudName && !/^[a-z0-9-]+$/.test(cloud)) e.cloudName = "Use lowercase letters, numbers and hyphens, e.g. acme-media.";
  const key = v.apiKey.trim();
  if (!key || (key !== opts.initial.apiKey && !/^\d{15}$/.test(key))) e.apiKey = "API key must be a 15-digit number.";
  if (!opts.editing && !v.apiSecret.trim()) e.apiSecret = "Enter the API secret.";
  const url = v.backendUrl.trim();
  if (!url || !url.startsWith("https://")) e.backendUrl = "Use an https:// URL.";
  else {
    try { new URL(url); } catch { e.backendUrl = "Enter a full URL, e.g. https://api.example.com/auth/verify"; }
  }
  return e;
}

export const FIELD_LABELS: Record<keyof TenantValues, string> = {
  companyId: "Company ID",
  cloudName: "Cloud name",
  apiKey: "API key",
  apiSecret: "API secret",
  backendUrl: "Backend URL",
};

export function joinList(items: string[]): string {
  if (items.length <= 1) return items.join("");
  return `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
}
