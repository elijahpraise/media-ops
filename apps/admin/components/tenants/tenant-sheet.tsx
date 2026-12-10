"use client";

import { useState, useTransition } from "react";
import { AlertCircle, CheckCircle2, Database, ExternalLink, Loader2, Lock, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { CopyButton } from "@/components/copy-button";
import { saveTenantAction, testCredentialsAction, type ActionResult, type TenantFormInput, type TestResult } from "@/lib/actions";
import { FIELD_LABELS, joinList, validateTenant, type FieldErrors, type TenantValues } from "@/lib/validation";
import type { Tenant } from "@/lib/tenants";
import { cn } from "@/lib/utils";

type ServerFailure = Extract<ActionResult, { ok: false }>;

function SectionHead({ label, link }: { label: string; link?: { href: string; text: string } }) {
  return (
    <div className="flex items-center justify-between border-b pb-2">
      <h3 className="text-2xs font-medium tracking-caps text-subtle-foreground uppercase">{label}</h3>
      {link && (
        <a href={link.href} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-xs text-primary-hover hover:underline">
          {link.text} <ExternalLink className="size-3" />
        </a>
      )}
    </div>
  );
}

function Tag({ children }: { children: React.ReactNode }) {
  return <span className="inline-flex h-[18px] items-center gap-1 rounded-sm bg-muted px-1.5 text-2xs text-subtle-foreground">{children}</span>;
}

function Field({
  id, label, tag, hint, error, children,
}: { id: string; label: string; tag?: React.ReactNode; hint?: string; error?: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-1.5">
      <div className="flex items-center gap-2">
        <Label htmlFor={id} className="text-sm font-medium">{label}</Label>
        {tag}
      </div>
      {children}
      {error ? (
        <p id={`${id}-error`} role="alert" className="flex items-start gap-1 text-xs text-destructive"><AlertCircle className="mt-0.5 size-3 shrink-0" />{error}</p>
      ) : hint ? (
        <p className="text-xs text-subtle-foreground">{hint}</p>
      ) : null}
    </div>
  );
}

export function TenantSheet({
  open, tenant, onOpenChange,
}: { open: boolean; tenant: Tenant | null; onOpenChange: (open: boolean) => void }) {
  const editing = tenant !== null;
  const [initial] = useState<TenantValues>(() => ({
    companyId: tenant?.companyId ?? crypto.randomUUID(),
    cloudName: tenant?.cloudName ?? "",
    apiKey: tenant?.apiKey ?? "",
    apiSecret: "",
    backendUrl: tenant?.backendUrl ?? "",
  }));

  const [values, setValues] = useState<TenantValues>(initial);
  const [touched, setTouched] = useState<Partial<Record<keyof TenantValues, boolean>>>({});
  const [attempted, setAttempted] = useState(false);
  const [secretFocused, setSecretFocused] = useState(false);
  const [replacingSecret, setReplacingSecret] = useState(!editing);
  const [serverError, setServerError] = useState<ServerFailure | null>(null);
  const [testResult, setTestResult] = useState<TestResult | null>(null);
  const [discardOpen, setDiscardOpen] = useState(false);
  const [discardLabels, setDiscardLabels] = useState<string[]>([]);
  const [saving, startSave] = useTransition();
  const [testing, startTest] = useTransition();

  const clientErrors = validateTenant(values, { editing, initial });
  const serverFieldErrors = (serverError?.fieldErrors ?? {}) as FieldErrors;
  const shown = (k: keyof TenantValues) => serverFieldErrors[k] ?? ((touched[k] || attempted) ? clientErrors[k] : undefined);
  const shownCount = (Object.keys(values) as (keyof TenantValues)[]).filter((k) => shown(k)).length;
  const hasClientErrors = Object.keys(clientErrors).length > 0;

  const changed = (Object.keys(initial) as (keyof TenantValues)[]).filter((k) => k !== "companyId" && values[k] !== initial[k]);
  const dirty = editing ? changed.length > 0 : true;
  const changedLabels = changed.map((k) => FIELD_LABELS[k]);

  const reset = () => {
    setValues(initial);
    setTouched({});
    setAttempted(false);
    setReplacingSecret(!editing);
    setServerError(null);
    setTestResult(null);
  };
  const close = () => { onOpenChange(false); reset(); };
  const requestClose = () => {
    if (changed.length > 0 && !saving) { setDiscardLabels(changedLabels); setDiscardOpen(true); } else close();
  };

  const set = (k: keyof TenantValues) => (e: React.ChangeEvent<HTMLInputElement>) => {
    setValues((v) => ({ ...v, [k]: e.target.value }));
    setServerError(null);
    setTestResult(null);
  };
  const blur = (k: keyof TenantValues) => () => setTouched((t) => ({ ...t, [k]: true }));

  const payload = (): TenantFormInput => ({ ...values, mode: editing ? "edit" : "create" });

  function save() {
    setAttempted(true);
    if (hasClientErrors) return;
    setServerError(null);
    startSave(async () => {
      const res = await saveTenantAction(payload());
      if (res.ok) {
        toast.success(res.message ?? "Saved");
        close();
      } else {
        setServerError(res);
      }
    });
  }

  function test() {
    setAttempted(true);
    if (hasClientErrors) return;
    startTest(async () => setTestResult(await testCredentialsAction(payload())));
  }

  const ctl = "h-touch md:h-control-lg";
  const inputCls = (k: keyof TenantValues, mono = true) => cn(ctl, "placeholder:text-subtle-foreground/60", mono && "font-mono text-xs", shown(k) && "border-destructive");
  const noun = editing ? "save changes" : "create tenant";

  const footerStatus = saving ? (
    <span className="flex items-center gap-1.5"><Loader2 className="size-3 animate-spin" /> Saving to Cloudflare KV…</span>
  ) : shownCount > 0 ? (
    <span className="flex items-center gap-1.5"><span className="size-1.5 rounded-full bg-warning" /> Unsaved · {shownCount} field{shownCount === 1 ? "" : "s"} need{shownCount === 1 ? "s" : ""} fixing</span>
  ) : editing && changed.length > 0 ? (
    <span className="flex items-center gap-1.5"><span className="size-1.5 rounded-full bg-warning" /> Unsaved changes: {changedLabels.join(", ")}</span>
  ) : !editing ? (
    <span className="flex items-center gap-1.5"><span className="size-1.5 rounded-full bg-warning" /> Unsaved new tenant</span>
  ) : null;

  return (
    <>
      <Sheet open={open} onOpenChange={(next) => (next ? onOpenChange(true) : requestClose())}>
        <SheetContent showCloseButton={false} className="w-full gap-0 sm:max-w-[560px]">
          <SheetHeader className="flex-row items-start justify-between gap-3 border-b px-6 py-4">
            <div className="min-w-0">
              <SheetTitle className="text-lg font-semibold">{editing ? `Edit ${tenant.cloudName}` : "Add tenant"}</SheetTitle>
              <SheetDescription>
                {editing ? "Changes apply to the Worker within ~60 s of saving." : "Register a company so the Worker can sign its uploads."}
              </SheetDescription>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <kbd className="hidden h-5 items-center rounded-sm border bg-muted px-1.5 font-mono text-2xs text-muted-foreground md:inline-flex">Esc</kbd>
              <Button type="button" variant="ghost" size="icon" onClick={requestClose} aria-label="Close"><X /></Button>
            </div>
          </SheetHeader>

          <form
            id="tenant-form"
            noValidate
            onSubmit={(e) => { e.preventDefault(); save(); }}
            onKeyDown={(e) => { if ((e.metaKey || e.ctrlKey) && e.key === "Enter") { e.preventDefault(); save(); } }}
            className="flex flex-1 flex-col gap-7 overflow-y-auto px-6 py-5"
          >
            {serverError && (
              <div role="alert" className="grid gap-1 rounded-lg border border-destructive bg-destructive-soft p-3">
                <p className="flex items-center gap-2 text-sm font-medium text-destructive"><AlertCircle className="size-4 shrink-0" />Couldn&apos;t {noun}</p>
                <p className="pl-6 text-sm text-foreground/90">
                  {Object.keys(serverFieldErrors).length > 0
                    ? `The server rejected ${Object.keys(serverFieldErrors).length} field${Object.keys(serverFieldErrors).length === 1 ? "" : "s"}. Nothing was saved; your entries are kept.`
                    : `${serverError.error} Nothing was saved; your entries are kept.`}
                </p>
                {serverError.requestId && (
                  <p className="pl-6 font-mono text-2xs text-subtle-foreground">save · {serverError.status} · req {serverError.requestId}</p>
                )}
              </div>
            )}

            <section className="grid gap-4">
              <SectionHead label="Identity" />
              <Field id="companyId" label="Company ID" tag={editing ? <Tag><Lock className="size-2.5" /> Read-only</Tag> : undefined} error={shown("companyId")}
                hint={editing ? "Apps send this as company_id when requesting a signature, so it can't change after creation." : "Generated for you. Paste an existing UUID if the app already uses one."}>
                <div className="flex gap-2">
                  <Input id="companyId" value={values.companyId} onChange={set("companyId")} onBlur={blur("companyId")} readOnly={editing}
                    aria-invalid={!!shown("companyId")} aria-describedby={shown("companyId") ? "companyId-error" : undefined}
                    className={cn(inputCls("companyId"), "flex-1", editing && "bg-muted text-muted-foreground")} />
                  {editing ? <CopyButton value={values.companyId} label="Copy company ID" toastTitle="Company ID copied" /> : (
                    <Button type="button" variant="outline" className={ctl} onClick={() => { setValues((v) => ({ ...v, companyId: crypto.randomUUID() })); setServerError(null); }}>Generate UUID</Button>
                  )}
                </div>
              </Field>
            </section>

            <section className="grid gap-4">
              <SectionHead label="Cloudinary credentials" link={{ href: "https://console.cloudinary.com/", text: "Open Cloudinary console" }} />
              <Field id="cloudName" label="Cloud name" error={shown("cloudName")} hint="Console → Dashboard → Product environment. Also the first part of your res.cloudinary.com URLs.">
                <Input id="cloudName" value={values.cloudName} onChange={set("cloudName")} onBlur={blur("cloudName")} placeholder="acme-media" autoComplete="off"
                  aria-invalid={!!shown("cloudName")} aria-describedby={shown("cloudName") ? "cloudName-error" : undefined} className={inputCls("cloudName")} />
              </Field>
              <Field id="apiKey" label="API key" error={shown("apiKey")} hint="Console → Settings → API Keys. A 15-digit number.">
                <Input id="apiKey" value={values.apiKey} onChange={set("apiKey")} onBlur={blur("apiKey")} placeholder="614839275510942" autoComplete="off" inputMode="numeric"
                  aria-invalid={!!shown("apiKey")} aria-describedby={shown("apiKey") ? "apiKey-error" : undefined} className={inputCls("apiKey")} />
              </Field>
              <Field id="apiSecret" label="API secret" error={shown("apiSecret")} tag={editing ? <Tag>Write-only</Tag> : undefined}
                hint={editing && !replacingSecret
                  ? "The stored secret is never shown. Replace it to rotate; the old one stops working on save."
                  : editing ? "Enter the new secret. The old one stops working on save." : "Visible while you type. Hidden on blur and never shown after saving."}>
                {replacingSecret ? (
                  <Input id="apiSecret" type={secretFocused ? "text" : "password"} value={values.apiSecret} onChange={set("apiSecret")}
                    onFocus={() => setSecretFocused(true)} onBlur={() => { setSecretFocused(false); blur("apiSecret")(); }}
                    autoComplete="off" spellCheck={false} placeholder="Enter API secret" autoFocus={editing}
                    aria-invalid={!!shown("apiSecret")} aria-describedby={shown("apiSecret") ? "apiSecret-error" : undefined} className={inputCls("apiSecret")} />
                ) : (
                  <div className="flex gap-2">
                    <Input id="apiSecret" value="••••••••" readOnly className={cn(ctl, "flex-1 bg-muted font-mono text-xs text-muted-foreground")} />
                    <Button type="button" variant="outline" className={ctl} onClick={() => setReplacingSecret(true)}>Replace secret</Button>
                  </div>
                )}
              </Field>

              <div className="grid gap-2 rounded-lg border p-3">
                <div className="flex items-center justify-between gap-3">
                  <p className="text-xs text-subtle-foreground">
                    {attempted && hasClientErrors ? "Fix the highlighted fields to test." : "Uses the values above. Credentials aren't changed."}
                  </p>
                  <Button type="button" variant="outline" className="h-control shrink-0" onClick={test} disabled={testing || (attempted && hasClientErrors)}>
                    {testing && <Loader2 className="animate-spin" />} Test credentials
                  </Button>
                </div>
                {testResult && (
                  <div role="status" className={cn("flex items-start gap-2 rounded-md border p-3",
                    testResult.ok ? "border-success bg-success-soft" : "border-destructive bg-destructive-soft")}>
                    {testResult.ok ? <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" /> : <AlertCircle className="mt-0.5 size-4 shrink-0 text-destructive" />}
                    <div className="grid gap-0.5">
                      <p className={cn("text-sm font-medium", testResult.ok ? "text-success" : "text-destructive")}>
                        {testResult.ok ? "Credentials work" : testResult.title}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {testResult.ok ? `Cloudinary accepted the key and secret for ${testResult.cloudName} · ${testResult.ms} ms` : testResult.body}
                      </p>
                    </div>
                  </div>
                )}
              </div>
            </section>

            <section className="grid gap-4">
              <SectionHead label="Token validation" />
              <Field id="backendUrl" label="Backend validation URL" error={shown("backendUrl")}
                hint="Your endpoint. The Worker forwards the user's Authorization header here and signs only if it returns 200.">
                <Input id="backendUrl" type="url" value={values.backendUrl} onChange={set("backendUrl")} onBlur={blur("backendUrl")} placeholder="https://api.example.com/auth/verify"
                  aria-invalid={!!shown("backendUrl")} aria-describedby={shown("backendUrl") ? "backendUrl-error" : undefined} className={inputCls("backendUrl")} />
              </Field>
            </section>

            <p className="flex items-start gap-2 rounded-lg bg-muted p-3 text-xs text-muted-foreground">
              <Database className="mt-0.5 size-3.5 shrink-0" />
              Credentials are stored in Cloudflare KV, encrypted at rest. The API secret is never sent to the browser.
            </p>
          </form>

          <div className="flex items-center justify-between gap-3 border-t bg-card px-6 py-3">
            <p className="min-w-0 text-xs text-subtle-foreground" aria-live="polite">{footerStatus}</p>
            <div className="flex shrink-0 gap-2">
              <Button type="button" variant="ghost" className={ctl} onClick={requestClose}>Cancel</Button>
              <Button type="submit" form="tenant-form" className={cn(ctl, "px-3.5")} disabled={saving || (editing && !dirty)}>
                {saving && <Loader2 className="animate-spin" />}{saving ? "Saving…" : editing ? "Save changes" : "Create tenant"}
              </Button>
            </div>
          </div>
        </SheetContent>
      </Sheet>

      <AlertDialog open={discardOpen} onOpenChange={setDiscardOpen}>
        <AlertDialogContent className="sm:max-w-[400px]">
          <AlertDialogHeader>
            <AlertDialogTitle>Discard unsaved changes?</AlertDialogTitle>
            <AlertDialogDescription>
              {editing
                ? `You changed ${joinList(discardLabels)}. Closing now loses those edits; the saved tenant stays as it was.`
                : `You've started a new tenant (${joinList(discardLabels)}). Closing now loses what you entered.`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep editing</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={() => { setDiscardOpen(false); close(); }}>Discard</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
