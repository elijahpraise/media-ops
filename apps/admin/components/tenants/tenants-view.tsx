"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { FirstRun, NoResults, PageHeader } from "@/components/tenants/tenant-states";
import { ArrowDownUp, Check, ChevronLeft, ChevronRight, CircleAlert, CircleCheck, CircleDashed, Copy, MoreHorizontal, Pencil, Search, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuShortcut, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { CopyButton } from "@/components/copy-button";
import { TenantSheet } from "@/components/tenants/tenant-sheet";
import { DeleteTenantDialog } from "@/components/tenants/delete-tenant-dialog";
import type { Tenant, TenantStatus } from "@/lib/tenants";
import { cn } from "@/lib/utils";

const PAGE_SIZE = 8;

type SortKey = "cloudName" | "companyId";
type Sort = { key: SortKey; dir: "asc" | "desc" };

const SORTS: { sort: Sort; label: string }[] = [
  { sort: { key: "cloudName", dir: "asc" }, label: "Cloud name, A–Z" },
  { sort: { key: "cloudName", dir: "desc" }, label: "Cloud name, Z–A" },
  { sort: { key: "companyId", dir: "asc" }, label: "Company ID, A–Z" },
  { sort: { key: "companyId", dir: "desc" }, label: "Company ID, Z–A" },
];

const sortLabel = (s: Sort) => SORTS.find((x) => x.sort.key === s.key && x.sort.dir === s.dir)!.label;

const shortId = (id: string) => (id.length > 16 ? `${id.slice(0, 8)}…${id.slice(-4)}` : id);
const maskKey = (key: string) => `${key.slice(0, 4)}••••`;
const hostOf = (url: string) => {
  try { return new URL(url).host; } catch { return url; }
};

const STATUS: Record<TenantStatus, { label: string; icon: typeof CircleCheck; cls: string }> = {
  verified: { label: "Verified", icon: CircleCheck, cls: "bg-success-soft text-success" },
  unchecked: { label: "Unchecked", icon: CircleDashed, cls: "border border-border bg-muted text-muted-foreground" },
  failing: { label: "Failing", icon: CircleAlert, cls: "bg-destructive-soft text-destructive" },
};

function StatusBadge({ status }: { status: TenantStatus }) {
  const { label, icon: Icon, cls } = STATUS[status];
  return (
    <span className={cn("inline-flex h-[22px] items-center gap-1 rounded-full px-2 text-xs font-medium", cls)}>
      <Icon className="size-3" />
      {label}
    </span>
  );
}

function Kbd({ children }: { children: React.ReactNode }) {
  return <kbd className="inline-flex h-5 min-w-5 items-center justify-center rounded-sm border bg-muted px-1.5 font-mono text-2xs text-muted-foreground">{children}</kbd>;
}

function copyId(t: Tenant) {
  navigator.clipboard.writeText(t.companyId);
  toast.success("Company ID copied", { description: shortId(t.companyId) });
}

function RowMenu({ t, onEdit, onDelete }: { t: Tenant; onEdit: () => void; onDelete: () => void }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger className={buttonVariants({ variant: "ghost", size: "icon" })} aria-label={`Actions for ${t.cloudName}`}>
        <MoreHorizontal />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-50">
        <DropdownMenuItem onClick={onEdit}><Pencil /> Edit <DropdownMenuShortcut>↵</DropdownMenuShortcut></DropdownMenuItem>
        <DropdownMenuItem onClick={() => copyId(t)}><Copy /> Copy ID <DropdownMenuShortcut>C</DropdownMenuShortcut></DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem variant="destructive" onClick={onDelete}><Trash2 /> Delete… <DropdownMenuShortcut>⌫</DropdownMenuShortcut></DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function MobileRowActions({ t, onEdit, onDelete }: { t: Tenant; onEdit: () => void; onDelete: () => void }) {
  const [open, setOpen] = useState(false);
  const item = "flex h-11 w-full items-center gap-3 rounded-md px-2 text-left text-sm hover:bg-accent";
  return (
    <>
      <Button variant="ghost" size="icon" aria-label={`Actions for ${t.cloudName}`} onClick={() => setOpen(true)}><MoreHorizontal /></Button>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="bottom" showCloseButton={false} className="gap-0 rounded-t-xl p-3 pb-6">
          <div className="mx-auto mb-3 h-1 w-9 rounded-full bg-border-strong" />
          <div className="px-2 pb-2">
            <SheetTitle className="text-base">{t.cloudName}</SheetTitle>
            <SheetDescription className="font-mono text-2xs">{t.companyId}</SheetDescription>
          </div>
          <button className={item} onClick={() => { setOpen(false); onEdit(); }}><Pencil className="size-4 text-muted-foreground" /> Edit tenant</button>
          <button className={item} onClick={() => { copyId(t); setOpen(false); }}><Copy className="size-4 text-muted-foreground" /> Copy Company ID</button>
          <button className={cn(item, "text-destructive")} onClick={() => { setOpen(false); onDelete(); }}><Trash2 className="size-4" /> Delete…</button>
        </SheetContent>
      </Sheet>
    </>
  );
}

export function TenantsView({ tenants }: { tenants: Tenant[] }) {
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<Sort>(SORTS[0].sort);
  const [page, setPage] = useState(0);
  const [focused, setFocused] = useState(-1);
  const [mobileLimit, setMobileLimit] = useState(PAGE_SIZE);
  const [sheet, setSheet] = useState<{ open: boolean; tenant: Tenant | null; n: number }>({ open: false, tenant: null, n: 0 });
  const [toDelete, setToDelete] = useState<Tenant | null>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered = q ? tenants.filter((t) => t.companyId.toLowerCase().includes(q) || t.cloudName.toLowerCase().includes(q)) : tenants;
    return [...filtered].sort((a, b) => {
      const r = a[sort.key].localeCompare(b[sort.key]);
      return sort.dir === "asc" ? r : -r;
    });
  }, [tenants, query, sort]);

  const pageCount = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const safePage = Math.min(page, pageCount - 1);
  const pageRows = rows.slice(safePage * PAGE_SIZE, (safePage + 1) * PAGE_SIZE);
  const focusedTenant = focused >= 0 ? pageRows[focused] : undefined;

  const openEdit = (t: Tenant) => setSheet((s) => ({ open: true, tenant: t, n: s.n + 1 }));
  const openAdd = () => setSheet((s) => ({ open: true, tenant: null, n: s.n + 1 }));

  const latest = useRef({ pageRows, focused, focusedTenant });
  useEffect(() => { latest.current = { pageRows, focused, focusedTenant }; });

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const el = e.target as HTMLElement;
      if (el.closest("input, textarea, select, [role=dialog], [role=alertdialog], [role=menu]") || e.metaKey || e.ctrlKey || e.altKey) return;
      const { pageRows: rowsNow, focused: f, focusedTenant: t } = latest.current;
      const k = e.key;
      if (k === "/") { e.preventDefault(); searchRef.current?.focus(); }
      else if (k.toLowerCase() === "n") { e.preventDefault(); openAdd(); }
      else if (k === "ArrowDown") { e.preventDefault(); setFocused(Math.min(rowsNow.length - 1, f + 1)); }
      else if (k === "ArrowUp") { e.preventDefault(); setFocused(Math.max(0, f - 1)); }
      else if (t && k === "Enter") { e.preventDefault(); openEdit(t); }
      else if (t && k.toLowerCase() === "c") { e.preventDefault(); copyId(t); }
      else if (t && (k === "Backspace" || k === "Delete")) { e.preventDefault(); setToDelete(t); }
      else if (k === "Escape") setFocused(-1);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const toggleSort = (key: SortKey) => setSort((s) => (s.key === key ? { key, dir: s.dir === "asc" ? "desc" : "asc" } : { key, dir: "asc" }));
  const ariaSort = (key: SortKey) => (sort.key === key ? (sort.dir === "asc" ? "ascending" : "descending") : "none");
  const th = "h-row-head px-4 text-2xs font-medium tracking-caps text-subtle-foreground uppercase";

  return (
    <>
      <PageHeader count={tenants.length} subtitle="Companies whose uploads the edge Worker signs." onAdd={openAdd} />

      {tenants.length === 0 ? (
        <FirstRun onAdd={openAdd} />
      ) : (
        <>
          <div className="mb-3 flex items-center gap-3">
            <div className="relative w-full md:max-w-[380px]">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-subtle-foreground" />
              <Input
                ref={searchRef}
                value={query}
                onChange={(e) => { setQuery(e.target.value); setPage(0); setFocused(-1); setMobileLimit(PAGE_SIZE); }}
                placeholder="Search by Company ID or cloud name"
                aria-label="Search tenants"
                className="h-control pr-9 pl-8"
              />
              <span className="pointer-events-none absolute top-1/2 right-2 hidden -translate-y-1/2 md:block"><Kbd>/</Kbd></span>
            </div>
            <DropdownMenu>
              <DropdownMenuTrigger className={cn(buttonVariants({ variant: "outline" }), "ml-auto h-control gap-2 px-3 max-md:w-10 max-md:px-0 max-md:justify-center")} aria-label={`Sort: ${sortLabel(sort)}`}>
                <ArrowDownUp className="size-3.5" /> <span className="max-md:hidden">{sortLabel(sort)}</span>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="min-w-44">
                {SORTS.map(({ sort: s, label }) => (
                  <DropdownMenuItem key={label} onClick={() => { setSort(s); setPage(0); setMobileLimit(PAGE_SIZE); }}>
                    {label}
                    {s.key === sort.key && s.dir === sort.dir && <Check className="ml-auto size-3.5" />}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>

          {rows.length === 0 ? (
            <>
              <NoResults query={query.trim()} onClear={() => setQuery("")} onAdd={openAdd} />
              <p className="mt-3 text-right text-xs text-subtle-foreground tabular">0 of {tenants.length} tenant{tenants.length === 1 ? "" : "s"}</p>
            </>
          ) : (
            <>
              <div className="hidden overflow-x-auto rounded-lg border lg:block">
                <Table>
                  <TableHeader className="bg-card">
                    <TableRow className="hover:bg-transparent">
                      <TableHead aria-sort={ariaSort("companyId")} className={cn(th, "w-[200px]")}>
                        <button className="uppercase" onClick={() => toggleSort("companyId")}>Company ID</button>
                      </TableHead>
                      <TableHead aria-sort={ariaSort("cloudName")} className={cn(th, "w-[170px]")}>
                        <button className="uppercase" onClick={() => toggleSort("cloudName")}>Cloud name</button>
                      </TableHead>
                      <TableHead className={cn(th, "hidden w-[130px] xl:table-cell")}>API key</TableHead>
                      <TableHead className={th}>Backend URL</TableHead>
                      <TableHead className={cn(th, "w-[130px]")}>Status</TableHead>
                      <TableHead className={cn(th, "w-14 px-2")}><span className="sr-only">Actions</span></TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {pageRows.map((t, i) => (
                      <TableRow
                        key={t.companyId}
                        data-focused={i === focused}
                        onClick={() => setFocused(i)}
                        className="h-row hover:bg-card data-[focused=true]:bg-card data-[focused=true]:ring-2 data-[focused=true]:ring-primary data-[focused=true]:ring-inset"
                      >
                        <TableCell className="px-4">
                          <div className="flex items-center gap-1">
                            <Tooltip>
                              <TooltipTrigger render={<code className="font-mono text-xs">{shortId(t.companyId)}</code>} />
                              <TooltipContent>{t.companyId}</TooltipContent>
                            </Tooltip>
                            <CopyButton value={t.companyId} label="Copy company ID" toastTitle="Company ID copied" />
                          </div>
                        </TableCell>
                        <TableCell className="px-4 text-sm font-medium">{t.cloudName}</TableCell>
                        <TableCell className="hidden px-4 xl:table-cell"><code className="font-mono text-xs text-muted-foreground">{maskKey(t.apiKey)}</code></TableCell>
                        <TableCell className="max-w-0 px-4">
                          <Tooltip>
                            <TooltipTrigger render={<span className="block truncate text-sm text-muted-foreground">{hostOf(t.backendUrl)}</span>} />
                            <TooltipContent>{t.backendUrl}</TooltipContent>
                          </Tooltip>
                        </TableCell>
                        <TableCell className="px-4"><StatusBadge status={t.status} /></TableCell>
                        <TableCell className="px-2"><RowMenu t={t} onEdit={() => openEdit(t)} onDelete={() => setToDelete(t)} /></TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>

              <ul className="space-y-2 lg:hidden">
                {rows.slice(0, mobileLimit).map((t) => (
                  <li key={t.companyId} className="rounded-lg border bg-card py-3 pr-2 pl-3.5">
                    <div className="flex items-center gap-2">
                      <p className="min-w-0 flex-1 truncate text-sm font-medium">{t.cloudName}</p>
                      <StatusBadge status={t.status} />
                      <MobileRowActions t={t} onEdit={() => openEdit(t)} onDelete={() => setToDelete(t)} />
                    </div>
                    <div className="-mt-1 flex items-center gap-1">
                      <code className="font-mono text-xs text-muted-foreground">{shortId(t.companyId)}</code>
                      <CopyButton value={t.companyId} label="Copy company ID" toastTitle="Company ID copied" />
                    </div>
                    <p className="mt-1 flex items-center gap-2 pr-1 text-xs text-muted-foreground">
                      <span className="truncate">{hostOf(t.backendUrl)}</span>
                      <span aria-hidden>·</span>
                      <code className="font-mono">{maskKey(t.apiKey)}</code>
                    </p>
                  </li>
                ))}
              </ul>
              <p className="mt-3 text-center text-xs text-subtle-foreground tabular lg:hidden">
                {Math.min(mobileLimit, rows.length)} of {rows.length}
                {mobileLimit < rows.length && (
                  <> · <button className="font-medium text-primary hover:underline" onClick={() => setMobileLimit((n) => n + PAGE_SIZE)}>Load more</button></>
                )}
              </p>

              <footer className="mt-3 hidden items-center gap-4 lg:flex">
                <div className="hidden items-center gap-4 text-xs text-subtle-foreground lg:flex">
                  {[["↑↓", "Move"], ["↵", "Edit"], ["C", "Copy ID"], ["⌫", "Delete"], ["/", "Search"]].map(([k, label]) => (
                    <span key={label} className="inline-flex items-center gap-1.5"><Kbd>{k}</Kbd>{label}</span>
                  ))}
                </div>
                <span className="ml-auto text-xs text-subtle-foreground tabular">
                  {pageRows.length} of {rows.length} tenant{rows.length === 1 ? "" : "s"}
                </span>
                <div className="flex gap-1">
                  <Button variant="outline" size="icon" aria-label="Previous page" disabled={safePage === 0} onClick={() => { setPage(safePage - 1); setFocused(-1); }}><ChevronLeft /></Button>
                  <Button variant="outline" size="icon" aria-label="Next page" disabled={safePage >= pageCount - 1} onClick={() => { setPage(safePage + 1); setFocused(-1); }}><ChevronRight /></Button>
                </div>
              </footer>
            </>
          )}
        </>
      )}

      <TenantSheet
        key={sheet.n}
        open={sheet.open}
        tenant={sheet.tenant}
        onOpenChange={(open) => setSheet((s) => ({ ...s, open }))}
      />
      <DeleteTenantDialog tenant={toDelete} onClose={() => setToDelete(null)} />
    </>
  );
}
