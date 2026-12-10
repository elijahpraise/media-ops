"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { BookOpen, Building2, CircleAlert, Copy, Plus, RotateCw, Search, X } from "lucide-react";
import { toast } from "sonner";
import { Button, buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { MobileBar } from "@/components/app-shell";
import { cn } from "@/lib/utils";

const HEADS = ["Company ID", "Cloud name", "API key", "Backend URL", "Status"];
const head = "h-row-head px-4 text-2xs font-medium tracking-caps text-subtle-foreground uppercase";

export function PageHeader({ count, subtitle, onAdd }: { count: number | null; subtitle: string; onAdd?: () => void }) {
  return (
    <>
    <MobileBar title="Tenants" count={count} heading>
      <Button size="sm" onClick={onAdd} disabled={!onAdd} className="h-8 px-3"><Plus /> Add</Button>
    </MobileBar>
    <header className="mb-6 hidden items-start justify-between gap-4 md:flex">
      <div>
        <div className="flex items-center gap-2">
          <h1 className="text-2xl font-semibold tracking-tight">Tenants</h1>
          {count !== null && (
            <span className="inline-flex h-5 items-center rounded-full bg-muted px-1.5 text-xs text-muted-foreground tabular">{count}</span>
          )}
        </div>
        <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p>
      </div>
      <Button onClick={onAdd} disabled={!onAdd} className="h-control px-3"><Plus /> Add tenant</Button>
    </header>
    </>
  );
}

export function TableShell({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={cn("overflow-hidden lg:rounded-lg lg:border", className)}>
      <div className="hidden h-row-head items-center border-b bg-card lg:flex" aria-hidden>
        {HEADS.map((h, i) => (
          <div key={h} className={cn(head, "flex items-center", [ "w-[200px]", "w-[170px]", "hidden w-[130px] xl:flex", "flex-1", "w-[130px]" ][i])}>{h}</div>
        ))}
        <div className="w-14" />
      </div>
      {children}
    </div>
  );
}

function ToolbarSkeleton() {
  return (
    <div className="mb-3 flex items-center gap-3">
      <Skeleton className="h-control w-full max-w-[380px]" />
      <Skeleton className="ml-auto h-control w-36" />
    </div>
  );
}

export function TenantsSkeleton() {
  return (
    <div role="status" aria-label="Loading tenants">
      <ToolbarSkeleton />
      <TableShell>
        {Array.from({ length: 8 }, (_, i) => (
          <div key={i} className="flex h-row items-center border-b last:border-b-0">
            <div className="w-[200px] px-4"><Skeleton className="h-3 w-28" /></div>
            <div className="w-[170px] px-4"><Skeleton className="h-3 w-24" /></div>
            <div className="hidden w-[130px] px-4 xl:block"><Skeleton className="h-3 w-14" /></div>
            <div className="flex-1 px-4"><Skeleton className="h-3 w-44" /></div>
            <div className="w-[130px] px-4"><Skeleton className="h-5 w-20 rounded-full" /></div>
            <div className="w-14" />
          </div>
        ))}
      </TableShell>
      <p className="mt-3 text-right text-xs text-subtle-foreground">Loading…</p>
    </div>
  );
}

export function TenantsError({ status, reason, requestId, at }: { status: number; reason: string; requestId: string; at: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const detail = `req ${requestId} · ${status} · ${at}`;
  return (
    <>
      <ToolbarSkeleton />
      <TableShell>
        <div className="flex flex-col items-center px-6 py-16 text-center" role="alert">
          <div className="mb-4 grid size-11 place-items-center rounded-full bg-destructive-soft"><CircleAlert className="size-5 text-destructive" /></div>
          <h2 className="text-base font-semibold">Couldn’t load tenants</h2>
          <p className="mt-1 max-w-md text-sm text-muted-foreground">
            The tenants API returned {status} ({reason}). Nothing was changed, and the Worker keeps signing with cached credentials.
          </p>
          <div className="mt-5 flex gap-2">
            <Button className="h-control px-3" disabled={pending} onClick={() => start(() => router.refresh())}>
              <RotateCw className={pending ? "animate-spin" : undefined} /> {pending ? "Retrying…" : "Retry"}
            </Button>
            <Button variant="outline" className="h-control px-3" onClick={() => { navigator.clipboard.writeText(detail); toast.success("Error details copied"); }}>
              <Copy /> Copy error details
            </Button>
          </div>
          <code className="mt-4 font-mono text-2xs text-subtle-foreground">{detail}</code>
        </div>
      </TableShell>
    </>
  );
}

export function NoResults({ query, onClear, onAdd }: { query: string; onClear: () => void; onAdd: () => void }) {
  return (
    <TableShell>
      <div className="flex flex-col items-center px-6 py-14 text-center">
        <div className="mb-4 grid size-11 place-items-center rounded-full bg-muted"><Search className="size-5 text-muted-foreground" /></div>
        <h2 className="text-base font-semibold">No tenants match “{query}”</h2>
        <p className="mt-1 max-w-md text-sm text-muted-foreground">
          Search checks the Company ID and cloud name.<span className="hidden md:inline"> Try a partial ID like 3f2a9c, or clear the search.</span>
        </p>
        <div className="mt-5 flex gap-2">
          <Button variant="outline" className="h-control px-3" onClick={onClear}><X /> Clear search</Button>
          <Button variant="ghost" className="hidden h-control px-3 md:inline-flex" onClick={onAdd}><Plus /> Add “{query}” as tenant</Button>
        </div>
      </div>
    </TableShell>
  );
}

export function FirstRun({ onAdd }: { onAdd: () => void }) {
  return (
    <div className="flex flex-col items-center px-2 py-16 text-center md:rounded-lg md:border md:border-dashed md:border-border-strong md:px-6 md:py-20">
      <div className="mb-4 grid size-11 place-items-center rounded-full bg-muted"><Building2 className="size-5 text-muted-foreground" /></div>
      <h2 className="text-lg font-semibold">Add your first tenant</h2>
      <p className="mt-1 max-w-md text-sm text-muted-foreground">
        A tenant is a company plus its Cloudinary credentials. Once saved, the Worker signs uploads for its Company ID.
      </p>
      <ol className="mt-5 hidden md:flex flex-wrap items-center justify-center gap-x-3 gap-y-2 text-xs text-muted-foreground">
        {["Add tenant", "Copy Company ID", "Call the Worker"].map((s, i) => (
          <li key={s} className="flex items-center gap-3">
            <span className="flex items-center gap-1.5">
              <span className="grid size-4 place-items-center rounded-full border text-2xs tabular">{i + 1}</span>
              {s}
            </span>
            {i < 2 && <span aria-hidden className="text-subtle-foreground">›</span>}
          </li>
        ))}
      </ol>
      <div className="mt-6 flex w-full flex-col gap-2 md:w-auto md:flex-row">
        <Button className="h-control justify-center px-3" onClick={onAdd}><Plus /> Add tenant</Button>
        <Link href="/guide" className={cn(buttonVariants({ variant: "ghost" }), "h-control justify-center px-3 md:border md:bg-background")}><BookOpen /> Developer guide</Link>
      </div>
      <p className="mt-4 hidden text-2xs text-subtle-foreground md:block">Press N anywhere to add a tenant</p>
    </div>
  );
}
