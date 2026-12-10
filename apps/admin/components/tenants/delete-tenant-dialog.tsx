"use client";

import { useState, useSyncExternalStore, useTransition } from "react";
import { CircleCheck, ClipboardX, Copy, Loader2, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Kbd } from "@/components/ui/kbd";
import { ToastIcon } from "@/components/ui/sonner";
import { deleteTenantAction } from "@/lib/actions";
import type { Tenant } from "@/lib/tenants";
import { cn } from "@/lib/utils";

const MOBILE = "(max-width: 767px)";
const subscribe = (cb: () => void) => {
  const mq = window.matchMedia(MOBILE);
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
};
const useIsMobile = () => useSyncExternalStore(subscribe, () => window.matchMedia(MOBILE).matches, () => false);

const BODY = "Deleting is permanent. The Worker stops signing uploads for this Company ID immediately, and the stored credentials are erased.";

/**
 * Design: "Delete Tenant" (desktop dialog, mobile bottom sheet). The user types the Company ID
 * (desktop) or the shorter cloud name (mobile) before the destructive button enables.
 */
function DeleteBody({ tenant, mobile, onClose }: { tenant: Tenant; mobile: boolean; onClose: () => void }) {
  const [typed, setTyped] = useState("");
  const [pending, start] = useTransition();
  const target = mobile ? tenant.cloudName : tenant.companyId;
  const matches = typed.trim() === target;
  const Title = mobile ? SheetTitle : AlertDialogTitle;
  const Description = mobile ? SheetDescription : AlertDialogDescription;
  const ctl = mobile ? "h-control-mobile" : "h-control";

  function remove() {
    if (!matches) return;
    start(async () => {
      const res = await deleteTenantAction(tenant.companyId);
      if (res.ok) {
        toast.success(`${tenant.cloudName} deleted`, {
          description: "Deleting is permanent, so there’s no undo.",
          icon: <ToastIcon tone="bg-success-soft text-success-text"><Trash2 /></ToastIcon>,
        });
        onClose();
      } else {
        toast.error("Couldn’t delete tenant", { description: res.error });
      }
    });
  }

  async function copyTarget() {
    try {
      await navigator.clipboard.writeText(target);
      toast.success(mobile ? "Cloud name copied" : "Company ID copied");
    } catch {
      toast.error("Couldn't access the clipboard", {
        description: "Your browser blocked it. Select the text and press ⌘C instead.",
        icon: <ToastIcon tone="bg-destructive-soft text-destructive-text"><ClipboardX /></ToastIcon>,
      });
    }
  }

  const deleteButton = (
    <Button variant="destructive" className={cn(ctl, mobile && "w-full")} disabled={!matches || pending} onClick={remove}>
      {pending ? <Loader2 className="animate-spin" /> : mobile ? <Trash2 /> : null}
      {pending ? "Deleting…" : mobile ? "Delete tenant" : "Delete permanently"}
    </Button>
  );

  return (
    <form onSubmit={(e) => { e.preventDefault(); remove(); }} className="flex flex-col">
      <div className={cn("flex flex-col gap-4", !mobile && "p-6")}>
        <div className="flex items-center gap-4">
          <div className="grid size-10 shrink-0 place-items-center rounded-control bg-destructive-soft text-destructive-text"><Trash2 className="size-5" /></div>
          <Title className="min-w-0 truncate text-xl leading-6 font-semibold">Delete {tenant.cloudName}?</Title>
        </div>
        <Description className="text-base leading-normal text-muted-foreground">{BODY}</Description>

        <div className="flex flex-col gap-2 pt-1">
          <label htmlFor="confirm-target" className="text-sm leading-4 font-semibold">
            Type the {mobile ? "cloud name" : "Company ID"} to confirm
          </label>
          <div className={cn("flex items-center gap-2 rounded-control border bg-muted pl-3", mobile ? "h-control-mobile" : "h-control pr-1")}>
            <code className="min-w-0 flex-1 truncate font-mono text-sm">{target}</code>
            <Button type="button" variant="ghost" className={cn("p-0 text-muted-foreground", mobile ? "size-11" : "size-7")} onClick={copyTarget}
              aria-label={mobile ? "Copy cloud name" : "Copy Company ID"}>
              <Copy className="size-4" />
            </Button>
          </div>
          <div className="relative">
            <Input
              id="confirm-target"
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              placeholder={mobile ? tenant.cloudName : "Paste or type the Company ID"}
              autoComplete="off"
              autoCapitalize="off"
              spellCheck={false}
              autoFocus={!mobile}
              aria-describedby={typed ? "confirm-hint" : undefined}
              className={cn(ctl, "font-mono text-sm placeholder:font-sans placeholder:text-base", matches && "border-success pr-9 focus-visible:ring-success")}
            />
            {matches && <CircleCheck aria-hidden className="absolute top-1/2 right-3 size-4 -translate-y-1/2 text-success-text" />}
          </div>
          {typed && (
            <p id="confirm-hint" role="status" className={cn("text-xs", matches ? "text-success-text" : "text-muted-foreground")}>
              {matches ? "Matches." : "Doesn’t match yet…"}
            </p>
          )}
        </div>
      </div>

      {mobile ? (
        <div className="flex flex-col gap-2 pt-5">
          {deleteButton}
          <Button type="button" variant="ghost" className={cn(ctl, "w-full")} onClick={onClose}>Cancel</Button>
        </div>
      ) : (
        <div className="flex items-center gap-2 border-t bg-background py-3 pr-4 pl-6">
          <span className="flex flex-1 items-center gap-1.5 text-xs text-muted-foreground"><Kbd className="h-5 min-w-4 px-1">Esc</Kbd> to cancel</span>
          <AlertDialogCancel variant="ghost">Cancel</AlertDialogCancel>
          {deleteButton}
        </div>
      )}
    </form>
  );
}

export function DeleteTenantDialog({ tenant, onClose }: { tenant: Tenant | null; onClose: () => void }) {
  const mobile = useIsMobile();
  const open = tenant !== null;
  const onOpenChange = (next: boolean) => !next && onClose();

  if (mobile) {
    return (
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent side="bottom" showCloseButton={false} className="gap-0 rounded-t-overlay border-t px-4 pt-2 pb-6">
          <div className="flex justify-center pb-4"><div className="h-1 w-9 rounded-full bg-border-strong" /></div>
          {tenant && <DeleteBody key={tenant.companyId} tenant={tenant} mobile onClose={onClose} />}
        </SheetContent>
      </Sheet>
    );
  }
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent className="gap-0 overflow-hidden p-0 data-[size=default]:max-w-[calc(100%-2rem)] data-[size=default]:sm:max-w-[480px]">
        {tenant && <DeleteBody key={tenant.companyId} tenant={tenant} mobile={false} onClose={onClose} />}
      </AlertDialogContent>
    </AlertDialog>
  );
}
