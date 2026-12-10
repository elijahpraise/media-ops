"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { FirstRun, NoResults, PageHeader, TableFooter, th } from "@/components/tenants/tenant-states";
import { ArrowDownAZ, ArrowDownZA, Check, ChevronDown, Copy, MoreHorizontal, Pencil, Search, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuShortcut, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { Separator } from "@/components/ui/separator";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { CopyButton } from "@/components/copy-button";
import { TenantSheet } from "@/components/tenants/tenant-sheet";
import { DeleteTenantDialog } from "@/components/tenants/delete-tenant-dialog";
import type { Tenant } from "@/lib/tenants";
import { StatusBadge } from "@/components/status-badge";
import { Kbd } from "@/components/ui/kbd";
import { CloudMark } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";

const PAGE_SIZE = 8;

function useMediaQuery(query: string) {
  return useSyncExternalStore(
    (cb) => { const m = window.matchMedia(query); m.addEventListener("change", cb); return () => m.removeEventListener("change", cb); },
    () => window.matchMedia(query).matches,
    () => true,
  );
}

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

function copyId(t: Tenant) {
  navigator.clipboard.writeText(t.companyId);
  toast.success("Company ID copied", { description: t.companyId, classNames: { description: "font-mono! text-xs!" } });
}

function RowMenu({ t, onEdit, onDelete }: { t: Tenant; onEdit: () => void; onDelete: () => void }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger className={cn(buttonVariants({ variant: "ghost", size: "icon-sm" }), "rounded-control [&_svg]:size-4")} aria-label={`Actions for ${t.cloudName}`}>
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
  const item = "flex h-13 w-full items-center gap-3 rounded-control px-3 text-left text-md font-medium hover:bg-accent [&_svg]:size-5 [&_svg]:text-muted-foreground";
  return (
    <>
      <Button variant="ghost" size="icon-lg" aria-label={`Actions for ${t.cloudName}`} onClick={() => setOpen(true)}><MoreHorizontal className="size-5" /></Button>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="bottom" showCloseButton={false} className="gap-1 rounded-t-overlay border-t px-4 pt-2 pb-6">
          <div className="flex justify-center pb-2"><div className="h-1 w-9 rounded-full bg-border-strong" /></div>
          <div className="flex items-center gap-2 px-1 pt-1 pb-3">
            <CloudMark name={t.cloudName} className="size-8 rounded-control text-base" />
            <div className="min-w-0 flex-1">
              <SheetTitle className="truncate text-md leading-tight font-semibold">{t.cloudName}</SheetTitle>
              <SheetDescription className="mt-0.5 font-mono text-xs text-muted-foreground">{shortId(t.companyId)}</SheetDescription>
            </div>
            <StatusBadge status={t.status} />
          </div>
          <button className={item} onClick={() => { setOpen(false); onEdit(); }}><Pencil /> Edit tenant</button>
          <button className={item} onClick={() => { copyId(t); setOpen(false); }}><Copy /> Copy Company ID</button>
          <Separator />
          <button className={cn(item, "text-destructive-text [&_svg]:text-destructive-text hover:bg-destructive-soft")} onClick={() => { setOpen(false); onDelete(); }}><Trash2 /> Delete…</button>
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
  const isDesktop = useMediaQuery("(min-width: 768px)");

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
  const SortIcon = sort.dir === "asc" ? ArrowDownAZ : ArrowDownZA;

  return (
    <>
      <PageHeader count={tenants.length} subtitle="Companies whose uploads the edge Worker signs." onAdd={openAdd} />

      {tenants.length === 0 ? (
        <FirstRun onAdd={openAdd} />
      ) : (
        <>
          <div className="mb-3 flex items-center gap-2 md:mb-5 md:gap-3">
            <div className="relative min-w-0 flex-1 md:w-[360px] md:flex-none">
              <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                ref={searchRef}
                value={query}
                onChange={(e) => { setQuery(e.target.value); setPage(0); setFocused(-1); setMobileLimit(PAGE_SIZE); }}
                placeholder={isDesktop ? "Search by Company ID or cloud name" : "Search tenants"}
                aria-label="Search tenants"
                className="h-control-mobile pl-9 text-sm md:h-control md:pr-9"
              />
              <span className="pointer-events-none absolute top-1/2 right-2 hidden -translate-y-1/2 md:block"><Kbd className="h-5 min-w-4 px-1">/</Kbd></span>
            </div>
            <DropdownMenu>
              <DropdownMenuTrigger
                className={cn(buttonVariants({ variant: "outline" }), "ml-auto gap-2 pr-2 pl-3 font-normal max-md:size-control-mobile max-md:justify-center max-md:p-0")}
                aria-label={`Sort: ${sortLabel(sort)}`}
              >
                <SortIcon className="size-4 md:text-muted-foreground" />
                <span className="text-sm text-muted-foreground max-md:hidden">Sort</span>
                <span className="text-sm font-medium max-md:hidden">{sortLabel(sort)}</span>
                <ChevronDown className="size-3.5 text-muted-foreground max-md:hidden" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="min-w-48">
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
            <NoResults query={query.trim()} total={tenants.length} onClear={() => setQuery("")} onAdd={openAdd} />
          ) : (
            <>
              <div className="hidden overflow-hidden rounded-card border lg:block">
                <Table>
                  <TableHeader className="bg-card">
                    <TableRow className="border-0 hover:bg-transparent">
                      <TableHead aria-sort={ariaSort("companyId")} className={cn(th, "w-[214px] pl-4")}>
                        <button className="uppercase hover:text-foreground" onClick={() => toggleSort("companyId")}>Company ID</button>
                      </TableHead>
                      <TableHead aria-sort={ariaSort("cloudName")} className={th}>
                        <button className="uppercase hover:text-foreground" onClick={() => toggleSort("cloudName")}>Cloud name</button>
                      </TableHead>
                      <TableHead className={cn(th, "hidden w-[166px] xl:table-cell")}>API key</TableHead>
                      <TableHead className={cn(th, "w-[256px]")}>Backend URL</TableHead>
                      <TableHead className={cn(th, "w-[146px]")}>Status</TableHead>
                      <TableHead className={cn(th, "w-[52px] pr-4")}><span className="sr-only">Actions</span></TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {pageRows.map((t, i) => (
                      <TableRow
                        key={t.companyId}
                        data-focused={i === focused}
                        onClick={() => setFocused(i)}
                        className="h-row border-0 border-t bg-background data-[focused=true]:bg-accent data-[focused=true]:shadow-[inset_0_0_0_2px_var(--ring)]"
                      >
                        <TableCell className="py-0 pr-2 pl-4">
                          <div className="flex items-center gap-1">
                            <Tooltip>
                              <TooltipTrigger render={<code className="font-mono text-xs text-muted-foreground">{shortId(t.companyId)}</code>} />
                              <TooltipContent>{t.companyId}</TooltipContent>
                            </Tooltip>
                            <CopyButton value={t.companyId} label="Copy company ID" toastTitle="Company ID copied" toastShowsValue />
                          </div>
                        </TableCell>
                        <TableCell className="max-w-0 px-2 py-0">
                          <div className="flex items-center gap-2">
                            <CloudMark name={t.cloudName} />
                            <span className="truncate text-base font-medium">{t.cloudName}</span>
                          </div>
                        </TableCell>
                        <TableCell className="hidden px-2 py-0 xl:table-cell"><code className="font-mono text-xs text-muted-foreground">{maskKey(t.apiKey)}</code></TableCell>
                        <TableCell className="max-w-0 px-2 py-0">
                          <Tooltip>
                            <TooltipTrigger render={<span className="block truncate text-sm text-muted-foreground">{hostOf(t.backendUrl)}</span>} />
                            <TooltipContent>{t.backendUrl}</TooltipContent>
                          </Tooltip>
                        </TableCell>
                        <TableCell className="px-2 py-0"><StatusBadge status={t.status} /></TableCell>
                        <TableCell className="py-0 pr-4 pl-2"><RowMenu t={t} onEdit={() => openEdit(t)} onDelete={() => setToDelete(t)} /></TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
                <TableFooter
                  count={`${safePage * PAGE_SIZE + pageRows.length} of ${rows.length} tenant${rows.length === 1 ? "" : "s"}`}
                  page={{
                    canPrev: safePage > 0,
                    canNext: safePage < pageCount - 1,
                    onPrev: () => { setPage(safePage - 1); setFocused(-1); },
                    onNext: () => { setPage(safePage + 1); setFocused(-1); },
                  }}
                />
              </div>

              <ul className="space-y-3 lg:hidden">
                {rows.slice(0, mobileLimit).map((t) => (
                  <li key={t.companyId} className="flex flex-col gap-2 rounded-card border bg-card pt-3 pr-2 pb-4 pl-4">
                    <div className="flex items-center gap-2">
                      <CloudMark name={t.cloudName} className="size-7 text-sm" />
                      <p className="min-w-0 flex-1 truncate text-md leading-tight font-semibold">{t.cloudName}</p>
                      <StatusBadge status={t.status} />
                      <MobileRowActions t={t} onEdit={() => openEdit(t)} onDelete={() => setToDelete(t)} />
                    </div>
                    <div className="flex items-center gap-1.5">
                      <code className="font-mono text-xs text-muted-foreground">{shortId(t.companyId)}</code>
                      <CopyButton value={t.companyId} label="Copy company ID" toastTitle="Company ID copied" toastShowsValue className="size-11" />
                    </div>
                    <p className="flex min-w-0 items-center text-sm leading-4 text-muted-foreground">
                      <span className="truncate">{hostOf(t.backendUrl)}</span>
                      <span aria-hidden className="px-1">·</span>
                      <code className="shrink-0 font-mono text-xs">{maskKey(t.apiKey)}</code>
                    </p>
                  </li>
                ))}
              </ul>
              {mobileLimit < rows.length && (
                <p className="mt-3 text-center text-xs text-muted-foreground tabular lg:hidden">
                  {mobileLimit} of {rows.length} · <button className="font-medium text-primary-soft-foreground hover:underline" onClick={() => setMobileLimit((n) => n + PAGE_SIZE)}>Load more</button>
                </p>
              )}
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
