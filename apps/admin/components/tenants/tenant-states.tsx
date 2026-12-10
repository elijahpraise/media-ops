"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { ArrowDownAZ, BookOpen, ChevronDown, ChevronLeft, ChevronRight, CircleAlert, Copy, LoaderCircle, Plus, RotateCw, Search, X } from "lucide-react";
import { toast } from "sonner";
import { Button, buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { MobileBar } from "@/components/app-shell";
import { Kbd } from "@/components/ui/kbd";
import { CloudIllustration } from "@/components/tenants/cloud-illustration";
import { cn } from "@/lib/utils";

/** Column widths shared by the live table and the state shells, so headers line up across states. */
export const COLS = {
  id: "w-[214px] pl-4",
  cloud: "flex-1",
  key: "hidden w-[166px] xl:flex",
  host: "w-[256px]",
  status: "w-[146px]",
  menu: "w-[52px] pr-4",
};
const HEADS: [string, string][] = [["Company ID", COLS.id], ["Cloud name", COLS.cloud], ["API key", COLS.key], ["Backend URL", COLS.host], ["Status", COLS.status]];
export const th = "h-row-head px-2 text-xs font-semibold tracking-caps text-muted-foreground uppercase";
const HINTS: [string[], string][] = [[["↑", "↓"], "Move"], [["↵"], "Edit"], [["C"], "Copy ID"], [["⌫"], "Delete"], [["/"], "Search"]];

export function PageHeader({ count, subtitle, onAdd }: { count: number | null; subtitle: string; onAdd?: () => void }) {
  return (
    <>
    <MobileBar title="Tenants" count={count} heading>
      <Button size="icon-lg" onClick={onAdd} disabled={!onAdd} aria-label="Add tenant"><Plus className="size-5" /></Button>
    </MobileBar>
    <p className="mt-4 mb-3 text-sm leading-4 text-muted-foreground md:hidden">{subtitle}</p>
    <header className="mb-5 hidden items-center justify-between gap-4 md:flex">
      <div className="min-w-0">
        <div className="flex items-center gap-2">
          <h1 className="text-3xl leading-tight font-semibold tracking-[-0.4px]">Tenants</h1>
          {count !== null && (
            <span className="inline-flex h-[22px] items-center rounded-full border bg-muted px-2 font-mono text-xs text-muted-foreground tabular">{count}</span>
          )}
        </div>
        <p className="mt-1 text-base leading-tight text-muted-foreground">{subtitle}</p>
      </div>
      <Button onClick={onAdd} disabled={!onAdd} className="pr-2 pl-3">
        <Plus /> Add tenant
        <kbd className="ml-1 inline-flex h-5 min-w-4 items-center justify-center rounded-md border border-b-2 border-on-primary-soft bg-primary-hover px-1 font-mono text-xs font-medium">N</kbd>
      </Button>
    </header>
    </>
  );
}

/** Bordered table frame with the column header row; on mobile it drops the frame and header. */
export function TableShell({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={cn("overflow-hidden lg:rounded-card lg:border", className)}>
      <div className="hidden h-row-head items-center bg-card lg:flex" aria-hidden>
        {HEADS.map(([h, w]) => <div key={h} className={cn(th, "flex items-center", w)}>{h}</div>)}
        <div className={COLS.menu} />
      </div>
      {children}
    </div>
  );
}

/** Design: "Table Footer". Key hints, row count and page arrows, inside the table's bottom edge. */
export function TableFooter({
  count, page, dim, className,
}: {
  count: string;
  page?: { canPrev: boolean; canNext: boolean; onPrev: () => void; onNext: () => void };
  dim?: boolean;
  className?: string;
}) {
  return (
    <footer className={cn("flex h-12 items-center gap-4 border-t bg-card pr-3 pl-4", className)}>
      <div className={cn("flex flex-1 items-center gap-4 text-xs text-muted-foreground", dim && "opacity-40")} aria-hidden={dim}>
        {HINTS.map(([keys, label]) => (
          <span key={label} className="inline-flex items-center gap-1">
            {keys.map((k) => <Kbd key={k} className="h-5 min-w-4 px-1">{k}</Kbd>)}
            <span className="ml-0.5">{label}</span>
          </span>
        ))}
      </div>
      <span className="text-xs text-muted-foreground tabular">{count}</span>
      <div className="flex gap-1">
        <Button variant="outline" size="icon-sm" className="rounded-control" aria-label="Previous page" disabled={!page?.canPrev} onClick={page?.onPrev}><ChevronLeft className="size-4" /></Button>
        <Button variant="outline" size="icon-sm" className="rounded-control" aria-label="Next page" disabled={!page?.canNext} onClick={page?.onNext}><ChevronRight className="size-4" /></Button>
      </div>
    </footer>
  );
}

function ToolbarSkeleton() {
  return (
    <div className="mb-3 flex items-center gap-2 md:mb-5 md:gap-3">
      <Skeleton className="h-control-mobile flex-1 rounded-control md:h-control md:w-[360px] md:flex-none" />
      <Skeleton className="ml-auto size-control-mobile rounded-control md:h-control md:w-[190px]" />
    </div>
  );
}

/** Mirrors the real toolbar, disabled, for the error state. */
function ToolbarDisabled() {
  return (
    <div className="mb-3 flex items-center gap-2 md:mb-5 md:gap-3" aria-hidden>
      <div className="flex h-control-mobile flex-1 items-center gap-2 rounded-control border px-3 text-sm text-muted-foreground opacity-50 md:h-control md:w-[360px] md:flex-none">
        <Search className="size-4" /> <span className="max-md:hidden">Search by Company ID or cloud name</span><span className="md:hidden">Search tenants</span>
      </div>
      <div className="ml-auto flex h-control-mobile w-11 items-center justify-center gap-2 rounded-control border opacity-45 md:h-control md:w-auto md:pr-2 md:pl-3">
        <ArrowDownAZ className="size-4 md:text-muted-foreground" />
        <span className="text-sm text-muted-foreground max-md:hidden">Sort</span>
        <span className="text-sm font-medium max-md:hidden">Cloud name, A–Z</span>
        <ChevronDown className="size-3.5 text-muted-foreground max-md:hidden" />
      </div>
    </div>
  );
}

const BARS = [[104, 96, 120], [122, 138, 150], [96, 84, 132], [112, 120, 110], [104, 104, 144], [118, 90, 126], [100, 128, 138], [122, 138, 150]];

export function TenantsSkeleton() {
  return (
    <div role="status" aria-label="Loading tenants">
      <ToolbarSkeleton />
      <TableShell>
        <div className="hidden lg:block">
          {BARS.map(([a, b, c], i) => (
            <div key={i} className="flex h-row items-center border-t" style={{ opacity: 1 - i * 0.08 }}>
              <div className={cn(COLS.id, "pr-2")}><Skeleton className="h-2.5 rounded-sm" style={{ width: a }} /></div>
              <div className={cn(COLS.cloud, "flex items-center gap-2 px-2")}><Skeleton className="size-6 rounded-md" /><Skeleton className="h-2.5 rounded-sm" style={{ width: b }} /></div>
              <div className={cn(COLS.key, "px-2")}><Skeleton className="h-2.5 w-16 rounded-sm" /></div>
              <div className={cn(COLS.host, "px-2")}><Skeleton className="h-2.5 rounded-sm" style={{ width: c }} /></div>
              <div className={cn(COLS.status, "px-2")}><Skeleton className="h-[22px] w-[76px] rounded-full" /></div>
              <div className={cn(COLS.menu, "flex justify-center pl-2")}><Skeleton className="h-1.5 w-5 rounded-sm" /></div>
            </div>
          ))}
        </div>
        <ul className="space-y-3 lg:hidden">
          {BARS.slice(0, 4).map(([a, b], i) => (
            <li key={i} className="flex flex-col gap-3 rounded-card border bg-card p-4" style={{ opacity: 1 - i * 0.15 }}>
              <div className="flex items-center gap-2"><Skeleton className="size-7 rounded-md" /><Skeleton className="h-3 rounded-sm" style={{ width: b }} /><Skeleton className="ml-auto h-[22px] w-[76px] rounded-full" /></div>
              <Skeleton className="h-2.5 rounded-sm" style={{ width: a }} />
              <Skeleton className="h-2.5 w-40 rounded-sm" />
            </li>
          ))}
        </ul>
      </TableShell>
      <p className="mt-5 flex items-center justify-center gap-2 text-sm text-muted-foreground">
        <LoaderCircle className="size-3.5 animate-spin" /> Loading…
      </p>
    </div>
  );
}

/** Centered icon, title, text and actions used inside the table for error and no-results. */
function StateBody({ icon, tone = "muted", title, children, className, ...rest }: {
  icon: React.ReactNode; tone?: "muted" | "error"; title: React.ReactNode; children: React.ReactNode; className?: string; role?: string;
}) {
  return (
    <div className={cn("flex flex-col items-center gap-3 px-6 py-16 text-center lg:border-t lg:p-8", className)} {...rest}>
      <div className={cn("grid size-12 place-items-center rounded-full [&_svg]:size-[22px]", tone === "error" ? "bg-destructive-soft text-destructive-text" : "bg-muted text-muted-foreground")}>{icon}</div>
      <h2 className="text-md leading-tight font-semibold tracking-[-0.1px]">{title}</h2>
      {children}
    </div>
  );
}

export function TenantsError({ status, reason, requestId, at }: { status: number; reason: string; requestId: string; at: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const detail = `req ${requestId} · ${status} · ${at}`;
  return (
    <>
      <ToolbarDisabled />
      <TableShell>
        <StateBody role="alert" tone="error" icon={<CircleAlert />} title="Couldn’t load tenants" className="lg:min-h-[520px] lg:justify-center">
          <p className="max-w-[440px] text-base leading-normal text-muted-foreground">
            The tenants API returned {status}. Nothing was changed, and the Worker keeps signing with cached credentials.
          </p>
          <div className="flex flex-col gap-2 pt-2 max-md:w-full md:flex-row">
            <Button variant="outline" className="max-md:h-control-mobile" disabled={pending} onClick={() => start(() => router.refresh())}>
              <RotateCw className={pending ? "animate-spin" : undefined} /> {pending ? "Retrying…" : "Retry"}
            </Button>
            <Button variant="ghost" className="max-md:h-control-mobile" onClick={() => { navigator.clipboard.writeText(`${detail} · ${reason}`); toast.success("Error details copied"); }}>
              <Copy /> Copy error details
            </Button>
          </div>
          <code className="font-mono text-xs text-muted-foreground">{detail}</code>
        </StateBody>
      </TableShell>
    </>
  );
}

export function NoResults({ query, total, onClear, onAdd }: { query: string; total: number; onClear: () => void; onAdd: () => void }) {
  return (
    <TableShell>
      <StateBody icon={<Search />} title={<>No tenants match “{query}”</>} className="lg:min-h-[460px] lg:justify-center">
        <p className="text-base leading-normal text-muted-foreground">Search checks the Company ID and cloud name.</p>
        <div className="flex flex-col gap-2 pt-2 max-md:w-full md:flex-row">
          <Button variant="outline" className="max-md:h-control-mobile" onClick={onClear}><X /> Clear search</Button>
          <Button variant="ghost" className="max-md:h-control-mobile" onClick={onAdd}><Plus /> Add “{query}” as tenant</Button>
        </div>
      </StateBody>
      <TableFooter dim count={`0 of ${total} tenant${total === 1 ? "" : "s"}`} className="hidden lg:flex" />
    </TableShell>
  );
}

const STEPS = ["Add tenant", "Copy Company ID", "Call the Worker"];

export function FirstRun({ onAdd }: { onAdd: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center gap-5 px-2 py-12 text-center md:min-h-[calc(100dvh-123px)] md:rounded-card md:border md:border-dashed md:border-border-strong md:p-12">
      <CloudIllustration className="max-md:h-[98px] max-md:w-auto" />
      <div className="flex max-w-[440px] flex-col items-center gap-2">
        <h2 className="text-xl leading-tight font-semibold tracking-[-0.1px]">Add your first tenant</h2>
        <p className="text-base leading-normal text-muted-foreground">
          A tenant is a company plus its Cloudinary credentials. Once saved, the Worker signs uploads for its Company ID.
        </p>
      </div>
      <ol className="hidden items-center gap-2 rounded-full border bg-card px-4 py-2 md:flex">
        {STEPS.map((s, i) => (
          <li key={s} className="flex items-center gap-2">
            <span className="flex items-center gap-2 text-sm font-medium">
              <span className="grid size-5 place-items-center rounded-full bg-primary-soft text-xs font-semibold text-primary-soft-foreground tabular">{i + 1}</span>
              {s}
            </span>
            {i < STEPS.length - 1 && <ChevronRight aria-hidden className="size-3.5 text-muted-foreground" />}
          </li>
        ))}
      </ol>
      <div className="flex w-full flex-col gap-2 md:w-auto md:flex-row">
        <Button className="max-md:h-control-mobile" onClick={onAdd}><Plus /> Add tenant</Button>
        <Link href="/guide" className={cn(buttonVariants({ variant: "ghost" }), "max-md:h-control-mobile")}><BookOpen /> Developer guide</Link>
      </div>
      <p className="hidden items-center gap-1.5 text-xs text-muted-foreground md:flex">
        Press <Kbd className="h-5 min-w-4 px-1">N</Kbd> anywhere to add a tenant
      </p>
    </div>
  );
}
