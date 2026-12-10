"use client";

import { useRef, useState, useTransition } from "react";
import { CircleAlert, CircleCheck, CircleX, Cloud, Database, EyeOff, Fingerprint, KeyRound, Link2, Loader2, Lock, Pencil, PlugZap, RefreshCw, TriangleAlert, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Kbd } from "@/components/ui/kbd";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { saveTenantAction, testCredentialsAction, type ActionResult, type TenantFormInput, type TestResult } from "@/lib/actions";
import { FIELD_LABELS, joinList, validateTenant, type FieldErrors, type TenantValues } from "@/lib/validation";
import type { Tenant } from "@/lib/tenants";
import { cn } from "@/lib/utils";

type ServerFailure = Extract<ActionResult, { ok: false }>;

function Section({ label, link, children }: { label: string; link?: { href: string; text: string }; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-xs font-semibold tracking-caps text-muted-foreground uppercase">{label}</h3>
        {link && (
          <a href={link.href} target="_blank" rel="noopener noreferrer" className="text-sm font-medium text-primary-soft-foreground hover:underline">
            {link.text} ↗
          </a>
        )}
      </div>
      {children}
    </section>
  );
}

/** Design: "Field Tag" (Read-only, Write-only). */
function Tag({ icon: Icon, children }: { icon: React.ElementType; children: React.ReactNode }) {
  return (
    <span className="inline-flex h-5 items-center gap-1 rounded-full border bg-muted pr-2 pl-1.5 text-xs font-medium text-muted-foreground">
      <Icon className="size-[11px]" /> {children}
    </span>
  );
}

function Field({
  id, label, tag, hint, error, children,
}: { id: string; label: string; tag?: React.ReactNode; hint?: string; error?: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex min-h-4 items-center gap-2">
        <Label htmlFor={id} className="text-sm leading-4 font-semibold">{label}</Label>
        {tag}
      </div>
      {children}
      {error ? (
        <p id={`${id}-error`} role="alert" className="flex items-start gap-1.5 text-xs leading-[1.45] text-destructive-text"><CircleAlert className="mt-px size-3.5 shrink-0" />{error}</p>
      ) : hint ? (
        <p className="text-xs leading-[1.45] text-muted-foreground">{hint}</p>
      ) : null}
    </div>
  );
}

/** Input with the design's 16px leading icon. */
function IconInput({ icon: Icon, className, ...props }: React.ComponentProps<typeof Input> & { icon: React.ElementType }) {
  return (
    <div className="relative min-w-0 flex-1">
      <Icon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
      <Input {...props} className={cn("pl-9", className)} />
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
  const cloudNameRef = useRef<HTMLInputElement>(null);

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
  // Empty fields are only flagged after a save or test attempt, so tabbing past one stays quiet.
  const blur = (k: keyof TenantValues) => () => { if (values[k].trim()) setTouched((t) => ({ ...t, [k]: true })); };

  const payload = (): TenantFormInput => ({ ...values, mode: editing ? "edit" : "create" });

  function save() {
    setAttempted(true);
    if (hasClientErrors) return;
    setServerError(null);
    startSave(async () => {
      const res = await saveTenantAction(payload());
      if (res.ok) {
        toast.success(res.message ?? "Saved", editing ? { description: "The Worker picks up new credentials on the next upload." } : undefined);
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

  const ctl = "h-control-mobile md:h-control";
  const inputCls = (k: keyof TenantValues) =>
    cn(ctl, "font-mono text-sm placeholder:font-sans placeholder:text-base", shown(k) && "border-destructive focus-visible:ring-destructive");
  const described = (k: keyof TenantValues) => ({ "aria-invalid": !!shown(k), "aria-describedby": shown(k) ? `${k}-error` : undefined });
  const noun = editing ? "save changes" : "create tenant";
  const filledCount = (Object.keys(values) as (keyof TenantValues)[]).filter((k) => k !== "companyId" && values[k].trim()).length;

  const dot = <span className="size-2 shrink-0 rounded-full bg-warning" />;
  const footerStatus = saving ? (
    <><Loader2 className="size-3.5 animate-spin" /> Saving to Cloudflare KV…</>
  ) : shownCount > 0 ? (
    <>{dot} Unsaved · {shownCount} field{shownCount === 1 ? "" : "s"} need{shownCount === 1 ? "s" : ""} fixing</>
  ) : editing && changed.length > 0 ? (
    <>{dot} Unsaved changes</>
  ) : !editing ? (
    <>{dot} Unsaved new tenant</>
  ) : null;

  return (
    <>
      <Sheet open={open} onOpenChange={(next) => (next ? onOpenChange(true) : requestClose())}>
        <SheetContent showCloseButton={false} initialFocus={editing ? undefined : cloudNameRef} className="gap-0 data-[side=right]:w-full data-[side=right]:border-l-0 data-[side=right]:sm:max-w-[560px] sm:rounded-l-overlay sm:data-[side=right]:border-l">
          <SheetHeader className="flex-row items-start gap-3 border-b pt-3 pr-2 pb-4 pl-4 md:py-4 md:pr-4 md:pl-6">
            <div className="min-w-0 flex-1 pt-2 md:pt-0">
              <SheetTitle className="text-xl leading-6 font-semibold tracking-[-0.2px]">{editing ? `Edit ${tenant.cloudName}` : "Add tenant"}</SheetTitle>
              <SheetDescription className="mt-1 text-sm leading-4">
                {editing ? "Update credentials or the validation URL. Changes apply to the next upload." : "Register a company so the Worker can sign its uploads."}
              </SheetDescription>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <Kbd className="hidden h-5 min-w-4 px-1 md:inline-flex">Esc</Kbd>
              <Button type="button" variant="ghost" className="size-control-mobile p-0 md:size-control" onClick={requestClose} aria-label="Close"><X className="size-4" /></Button>
            </div>
          </SheetHeader>

          <form
            id="tenant-form"
            noValidate
            onSubmit={(e) => { e.preventDefault(); save(); }}
            onKeyDown={(e) => { if ((e.metaKey || e.ctrlKey) && e.key === "Enter") { e.preventDefault(); save(); } }}
            className="flex flex-1 flex-col gap-5 overflow-y-auto p-4 md:px-6 md:py-5"
          >
            {serverError && (
              <div role="alert" className="flex gap-2 rounded-control border border-destructive-border bg-destructive-soft p-3">
                <CircleAlert className="mt-px size-4 shrink-0 text-destructive-text" />
                <div className="flex min-w-0 flex-col gap-0.5 text-sm leading-4">
                  <p className="font-semibold text-destructive-text">Couldn&apos;t {noun}.</p>
                  <p>{Object.keys(serverFieldErrors).length > 0 ? "" : `${serverError.error} `}Nothing was saved; your entries are kept.</p>
                  {serverError.requestId && (
                    <p className="mt-1 font-mono text-xs text-muted-foreground">save · {serverError.status} · req {serverError.requestId}</p>
                  )}
                </div>
              </div>
            )}

            <Section label="Identity">
              <Field id="companyId" label="Company ID" tag={editing ? <Tag icon={Lock}>Read-only</Tag> : undefined} error={shown("companyId")}
                hint={editing ? "Used by your app to call the Worker. It can't change after creation." : "Generated for you. Paste an existing UUID if the app already uses one."}>
                <div className="flex gap-2">
                  <IconInput icon={Fingerprint} id="companyId" value={values.companyId} onChange={set("companyId")} onBlur={blur("companyId")} readOnly={editing}
                    {...described("companyId")} className={cn(inputCls("companyId"), editing && "bg-muted opacity-50")} />
                  {!editing && (
                    <Button type="button" variant="outline" className={cn(ctl, "max-md:w-11 max-md:p-0")} aria-label="Generate UUID"
                      onClick={() => { setValues((v) => ({ ...v, companyId: crypto.randomUUID() })); setServerError(null); }}>
                      <RefreshCw /> <span className="max-md:hidden">Generate UUID</span>
                    </Button>
                  )}
                </div>
              </Field>
            </Section>

            <Section label="Cloudinary credentials" link={{ href: "https://console.cloudinary.com/", text: "Open Cloudinary console" }}>
              <Field id="cloudName" label="Cloud name" error={shown("cloudName")} hint="Console → Dashboard → Product environment.">
                <IconInput ref={cloudNameRef} icon={Cloud} id="cloudName" value={values.cloudName} onChange={set("cloudName")} onBlur={blur("cloudName")} placeholder="acme-media" autoComplete="off"
                  {...described("cloudName")} className={inputCls("cloudName")} />
              </Field>
              <Field id="apiKey" label="API key" error={shown("apiKey")} hint="Console → Settings → API Keys. A 15-digit number.">
                <IconInput icon={KeyRound} id="apiKey" value={values.apiKey} onChange={set("apiKey")} onBlur={blur("apiKey")} placeholder="614839275510942" autoComplete="off" inputMode="numeric"
                  {...described("apiKey")} className={inputCls("apiKey")} />
              </Field>
              <Field id="apiSecret" label="API secret" error={shown("apiSecret")} tag={editing ? <Tag icon={EyeOff}>Write-only</Tag> : undefined}
                hint={editing && !replacingSecret
                  ? "Stored encrypted. Replace it to rotate; the current secret is never shown."
                  : editing ? "Enter the new secret. The old one stops working on save." : "Visible while you type. Hidden on blur and never shown after saving."}>
                {replacingSecret ? (
                  <IconInput icon={Lock} id="apiSecret" type={secretFocused ? "text" : "password"} value={values.apiSecret} onChange={set("apiSecret")}
                    onFocus={() => setSecretFocused(true)} onBlur={() => { setSecretFocused(false); blur("apiSecret")(); }}
                    placeholder="Paste the API secret" autoComplete="off" autoFocus={editing}
                    {...described("apiSecret")} className={inputCls("apiSecret")} />
                ) : (
                  <div className="flex gap-2">
                    <IconInput icon={Lock} id="apiSecret" value="••••••••" readOnly aria-label="API secret (hidden)" className={cn(ctl, "bg-muted font-mono text-sm opacity-50")} />
                    <Button type="button" variant="outline" className={ctl} onClick={() => setReplacingSecret(true)}><Pencil /> Replace secret</Button>
                  </div>
                )}
              </Field>

              <div className="flex flex-col gap-2 rounded-control border bg-background p-3">
                <div className="flex items-center gap-3">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm leading-4 font-semibold">Test credentials</p>
                    {!testResult && (
                      <p className="mt-0.5 text-xs leading-[1.45] text-muted-foreground">
                        {attempted && hasClientErrors ? "Fix the highlighted fields to test." : "Checks these credentials with Cloudinary. Nothing is saved."}
                      </p>
                    )}
                  </div>
                  <Button type="button" variant="outline" className={cn(ctl, "shrink-0")} onClick={test} disabled={testing || hasClientErrors}>
                    {testing ? <Loader2 className="animate-spin" /> : <PlugZap />} {testing ? "Testing…" : testResult ? "Test again" : "Test"}
                  </Button>
                </div>
                {testResult && (
                  <div role="status" className={cn("flex gap-2 rounded-control px-3 py-2", testResult.ok ? "bg-success-soft" : "bg-destructive-soft")}>
                    {testResult.ok ? <CircleCheck className="mt-px size-4 shrink-0 text-success-text" /> : <CircleX className="mt-px size-4 shrink-0 text-destructive-text" />}
                    <div className="flex min-w-0 flex-col gap-0.5 text-sm leading-4">
                      <p className={cn("font-semibold", testResult.ok ? "text-success-text" : "text-destructive-text")}>
                        {testResult.ok ? "Credentials work" : testResult.title}
                      </p>
                      <p>{testResult.ok ? `Cloudinary accepted the key and secret for ${testResult.cloudName} · ${testResult.ms} ms` : testResult.body}</p>
                    </div>
                  </div>
                )}
              </div>
            </Section>

            <Section label="Token validation">
              <Field id="backendUrl" label="Backend validation URL" error={shown("backendUrl")}
                hint="Your endpoint. The Worker forwards the user’s Authorization header here and signs only if it returns 200.">
                <IconInput icon={Link2} id="backendUrl" type="url" value={values.backendUrl} onChange={set("backendUrl")} onBlur={blur("backendUrl")} placeholder="https://api.example.com/auth/verify"
                  {...described("backendUrl")} className={inputCls("backendUrl")} />
              </Field>
            </Section>

            <p className="flex gap-2 rounded-control border bg-muted px-3 py-2 text-sm leading-[1.45] text-muted-foreground">
              <Database className="mt-0.5 size-4 shrink-0" />
              Credentials are stored in Cloudflare KV, encrypted at rest. The API secret is never sent to the browser.
            </p>
          </form>

          <div className="flex flex-col gap-2 border-t bg-card px-4 pt-3 pb-6 md:flex-row md:items-center md:px-6 md:py-3">
            <p className="flex min-w-0 flex-1 items-center gap-2 text-sm leading-4 text-muted-foreground" aria-live="polite">{footerStatus}</p>
            <Button type="submit" form="tenant-form" className={cn(ctl, "md:order-last")} disabled={saving || (editing && !dirty)}>
              {saving && <Loader2 className="animate-spin" />}{saving ? "Saving…" : editing ? "Save changes" : "Create tenant"}
            </Button>
            <Button type="button" variant="ghost" className={ctl} onClick={requestClose}>Cancel</Button>
          </div>
        </SheetContent>
      </Sheet>

      <AlertDialog open={discardOpen} onOpenChange={setDiscardOpen}>
        <AlertDialogContent className="gap-0 overflow-hidden p-0 data-[size=default]:max-w-[calc(100%-2rem)] data-[size=default]:sm:max-w-[400px]">
          <div className="flex flex-col gap-2 p-6">
            <div className="mb-1 grid size-9 place-items-center rounded-full bg-warning-soft"><TriangleAlert className="size-[18px] text-warning-text" /></div>
            <AlertDialogTitle className="text-md leading-tight font-semibold">Discard unsaved changes?</AlertDialogTitle>
            <AlertDialogDescription className="text-base leading-normal text-muted-foreground">
              {editing
                ? `You changed ${joinList(discardLabels)}. Discarding keeps the saved tenant as it was and closes the sheet.`
                : `You've filled in ${filledCount || discardLabels.length} field${(filledCount || discardLabels.length) === 1 ? "" : "s"} for this new tenant. Discarding clears them and closes the sheet.`}
            </AlertDialogDescription>
          </div>
          <AlertDialogFooter className="mx-0 mb-0 rounded-none bg-transparent px-6 py-4">
            <AlertDialogCancel>Keep editing</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={() => { setDiscardOpen(false); close(); }}>Discard</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
