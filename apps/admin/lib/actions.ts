"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/access";
import { getStoredTenant, putTenant, removeTenant } from "@/lib/tenants";

export type ActionResult =
  | { ok: true; message?: string }
  | { ok: false; error: string; fieldErrors?: Record<string, string>; status?: number; requestId?: string };

export type TestResult =
  | { ok: true; ms: number; cloudName: string }
  | { ok: false; title: string; body: string };

const newRequestId = () => crypto.randomUUID().replace(/-/g, "").slice(0, 8).replace(/^(.{4})/, "$1-");

function fail(action: string, status: number, error: string, fieldErrors?: Record<string, string>): ActionResult {
  const requestId = newRequestId();
  console.error(`[ADMIN] ${action} failed | status=${status} | req=${requestId} | ${error}`);
  return { ok: false, error, fieldErrors, status, requestId };
}

const schema = z.object({
  companyId: z.string().trim().regex(/^[A-Za-z0-9_-]{1,128}$/, "Letters, numbers, - and _ only"),
  cloudName: z.string().trim().min(1, "Required"),
  apiKey: z.string().trim().min(1, "Required"),
  apiSecret: z.string().trim().optional(),
  backendUrl: z.string().trim().url("Must be a valid URL").refine((u) => u.startsWith("https://"), "Must use https://"),
});

export type TenantFormInput = z.input<typeof schema> & { mode: "create" | "edit" };

function fieldErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) out[String(issue.path[0])] ??= issue.message;
  return out;
}

export async function saveTenantAction(input: TenantFormInput): Promise<ActionResult> {
  await requireUser();
  const parsed = schema.safeParse(input);
  if (!parsed.success) return fail("saveTenant", 400, "Fix the highlighted fields.", fieldErrors(parsed.error));

  const { companyId, cloudName, apiKey, apiSecret, backendUrl } = parsed.data;
  const existing = await getStoredTenant(companyId);

  if (input.mode === "create" && existing) {
    return fail("saveTenant", 409, "A tenant with this Company ID already exists.", {
      companyId: `Already used by ${existing.cloudName}. Generate a new UUID or paste a different one.`,
    });
  }
  if (input.mode === "edit" && !existing) return fail("saveTenant", 404, "This tenant no longer exists.");

  const secret = apiSecret || existing?.apiSecret || "";
  if (!secret) return fail("saveTenant", 400, "API secret is required.", { apiSecret: "Required." });

  await putTenant(companyId, { cloudName, apiKey, apiSecret: secret, backendUrl }); // lastCheck is dropped on purpose: edited credentials are unchecked again
  revalidatePath("/");
  return { ok: true, message: input.mode === "create" ? `${cloudName} added` : `${cloudName} updated` };
}

export async function deleteTenantAction(companyId: string): Promise<ActionResult> {
  await requireUser();
  await removeTenant(companyId);
  revalidatePath("/");
  return { ok: true };
}

/** Pings Cloudinary with the supplied (or stored) credentials. Never returns the secret. */
export async function testCredentialsAction(
  input: Pick<TenantFormInput, "companyId" | "cloudName" | "apiKey" | "apiSecret" | "mode">,
): Promise<TestResult> {
  await requireUser();
  const cloudName = input.cloudName?.trim();
  const apiKey = input.apiKey?.trim();
  if (!cloudName || !apiKey) return { ok: false, title: "Can't test yet", body: "Enter the cloud name and API key first." };

  const secret = input.apiSecret?.trim() || (input.mode === "edit" ? (await getStoredTenant(input.companyId))?.apiSecret : "");
  if (!secret) return { ok: false, title: "Can't test yet", body: "Enter the API secret to test." };

  const started = Date.now();
  let result: TestResult;
  try {
    const res = await fetch(`https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/ping`, {
      headers: { Authorization: `Basic ${btoa(`${apiKey}:${secret}`)}` },
      signal: AbortSignal.timeout(8000),
    });
    if (res.ok) {
      result = { ok: true, ms: Date.now() - started, cloudName };
    } else {
      const detail = await res.json().then((j) => (j as { error?: { message?: string } })?.error?.message, () => undefined);
      result = {
        ok: false,
        title: "Cloudinary rejected these credentials",
        body: `${res.status} ${detail ?? (res.status === 401 ? "Unauthorized. Check the key matches the secret's row." : "Unexpected response.")}`,
      };
    }
  } catch {
    return { ok: false, title: "Couldn't reach Cloudinary", body: "The request timed out or the network failed. Try again." };
  }

  // Record the outcome only when we tested exactly what's stored (not unsaved edits).
  if (input.mode === "edit" && !input.apiSecret?.trim()) {
    const stored = await getStoredTenant(input.companyId);
    if (stored && stored.cloudName === cloudName && stored.apiKey === apiKey) {
      await putTenant(input.companyId, { ...stored, lastCheck: { ok: result.ok, at: Date.now() } });
      revalidatePath("/");
    }
  }
  return result;
}
