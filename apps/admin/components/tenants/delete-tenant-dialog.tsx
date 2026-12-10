"use client";

import { useState, useSyncExternalStore, useTransition } from "react";
import { Check, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CopyButton } from "@/components/copy-button";
import { deleteTenantAction } from "@/lib/actions";
import type { Tenant } from "@/lib/tenants";
import { cn } from "@/lib/utils";

const SOLID = "bg-destructive text-white hover:bg-destructive/90 dark:bg-destructive dark:hover:bg-destructive/90";
const MOBILE = "(max-width: 767px)";
const subscribe = (cb: () => void) => {
  const mq = window.matchMedia(MOBILE);
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
};
const useIsMobile = () => useSyncExternalStore(subscribe, () => window.matchMedia(MOBILE).matches, () => false);

function useDelete(tenant: Tenant, onClose: () => void) {
  const [pending, start] = useTransition();
  function remove() {
    start(async () => {
      const res = await deleteTenantAction(tenant.companyId);
      if (res.ok) {
        toast.success(`${tenant.cloudName} deleted`, { description: "Deleting is permanent, so there’s no undo. Re-add the tenant to restore uploads." });
        onClose();
      } else {
        toast.error(res.error);
      }
    });
  }
  return { pending, remove };
}

function ConfirmField({ value, onChange, matches, hint }: { value: string; onChange: (v: string) => void; matches: boolean; hint: string | null }) {
  return (
    <div className="grid gap-1.5">
      <div className="relative">
        <Input
          id="confirm-id"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
          className={cn("h-control-lg pr-9 font-mono text-xs", matches && "border-success focus-visible:border-success")}
        />
        {matches && <Check className="absolute top-1/2 right-3 size-4 -translate-y-1/2 text-success" aria-hidden />}
      </div>
      {hint && <p className={cn("text-xs", matches ? "text-success" : "text-subtle-foreground")} role="status">{hint}</p>}
    </div>
  );
}

function DesktopBody({ tenant, onClose }: { tenant: Tenant; onClose: () => void }) {
  const [typed, setTyped] = useState("");
  const { pending, remove } = useDelete(tenant, onClose);
  const matches = typed === tenant.companyId;
  const hint = matches ? "Matches. Paste is allowed." : typed ? "Doesn’t match yet. “Delete permanently” stays disabled until it does." : null;

  return (
    <>
      <AlertDialogHeader className="flex-row gap-3 text-left">
        <div className="grid size-8 shrink-0 place-items-center rounded-md bg-destructive-soft text-destructive"><Trash2 className="size-4" /></div>
        <div className="grid gap-1">
          <AlertDialogTitle>Delete {tenant.cloudName}?</AlertDialogTitle>
          <AlertDialogDescription>
            Deleting is permanent. The Worker stops signing uploads for this Company ID immediately, and the stored credentials are erased.
          </AlertDialogDescription>
        </div>
      </AlertDialogHeader>
      <div className="grid gap-2">
        <label htmlFor="confirm-id" className="text-sm font-medium">Type the Company ID to confirm</label>
        <div className="flex items-center justify-between gap-2 rounded-md bg-muted px-3 py-2">
          <code className="truncate font-mono text-xs">{tenant.companyId}</code>
          <CopyButton value={tenant.companyId} label="Copy company ID" />
        </div>
        <ConfirmField value={typed} onChange={setTyped} matches={matches} hint={hint} />
      </div>
      <AlertDialogFooter className="items-center sm:justify-between">
        <span className="hidden text-2xs text-subtle-foreground sm:inline">Esc to cancel</span>
        <div className="flex flex-col-reverse gap-2 sm:flex-row">
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <Button variant="destructive" className={SOLID} disabled={!matches || pending} onClick={remove}>
            <Trash2 /> {pending ? "Deleting…" : "Delete permanently"}
          </Button>
        </div>
      </AlertDialogFooter>
    </>
  );
}

function MobileSheet({ tenant, onClose }: { tenant: Tenant | null; onClose: () => void }) {
  return (
    <Sheet open={tenant !== null} onOpenChange={(open) => !open && onClose()}>
      <SheetContent side="bottom" showCloseButton={false} className="gap-0 rounded-t-xl p-4 pb-6">
        <div className="mx-auto mb-4 h-1 w-9 rounded-full bg-border-strong" />
        {tenant && <MobileBody key={tenant.companyId} tenant={tenant} onClose={onClose} />}
      </SheetContent>
    </Sheet>
  );
}

function MobileBody({ tenant, onClose }: { tenant: Tenant; onClose: () => void }) {
  const [typed, setTyped] = useState("");
  const { pending, remove } = useDelete(tenant, onClose);
  const matches = typed === tenant.cloudName;
  return (
    <div className="grid gap-3">
      <div className="grid gap-1">
        <SheetTitle className="text-base">Delete “{tenant.cloudName}”?</SheetTitle>
        <SheetDescription>Uploads for this Company ID stop immediately. Credentials can’t be recovered.</SheetDescription>
      </div>
      <label htmlFor="confirm-id" className="text-sm font-medium">Type <span className="font-mono">{tenant.cloudName}</span> to confirm</label>
      <ConfirmField value={typed} onChange={setTyped} matches={matches} hint={null} />
      <Button variant="destructive" className={cn(SOLID, "h-control-lg justify-center")} disabled={!matches || pending} onClick={remove}>
        <Trash2 /> {pending ? "Deleting…" : "Delete tenant"}
      </Button>
      <Button variant="ghost" className="h-control justify-center" onClick={onClose}>Cancel</Button>
    </div>
  );
}

export function DeleteTenantDialog({ tenant, onClose }: { tenant: Tenant | null; onClose: () => void }) {
  const mobile = useIsMobile();
  if (mobile) return <MobileSheet tenant={tenant} onClose={onClose} />;
  return (
    <AlertDialog open={tenant !== null} onOpenChange={(open) => !open && onClose()}>
      <AlertDialogContent className="sm:max-w-[480px]">
        {tenant && <DesktopBody key={tenant.companyId} tenant={tenant} onClose={onClose} />}
      </AlertDialogContent>
    </AlertDialog>
  );
}
