"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useRef, useState, useSyncExternalStore, useTransition } from "react";
import { useTheme } from "next-themes";
import { BookOpen, Building2, ChevronsUpDown, KeyRound, Keyboard, LogOut, Menu, Monitor, Moon, PanelLeftClose, PanelLeftOpen, ShieldCheck, Sun, X } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { Kbd } from "@/components/ui/kbd";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { logoutAction } from "@/lib/auth-actions";
import type { AuthMethod } from "@/lib/access";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuShortcut, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

const SIDEBAR_COOKIE = "media_ops_sidebar";

const nav = [
  { href: "/", label: "Tenants", icon: Building2, keys: ["G", "T"] },
  { href: "/guide", label: "Developer guide", icon: BookOpen, keys: ["G", "D"] },
];

const themes = [
  { value: "light", icon: Sun, label: "Light" },
  { value: "dark", icon: Moon, label: "Dark" },
  { value: "system", icon: Monitor, label: "System" },
] as const;

const SHORTCUTS: { group: string; items: [string, string][] }[] = [
  { group: "Tenants", items: [["↑ ↓", "Move between rows"], ["↵", "Edit tenant"], ["C", "Copy Company ID"], ["⌫", "Delete tenant"], ["/", "Search"], ["N", "Add tenant"]] },
  { group: "Go to", items: [["G T", "Tenants"], ["G D", "Developer guide"]] },
  { group: "General", items: [["?", "Show this list"]] },
];

const displayName = (email: string) => {
  const local = email.split("@")[0] || email;
  return local.split(/[._-]+/).filter(Boolean).map((w) => w[0].toUpperCase() + w.slice(1)).join(" ") || email;
};
const initials = (name: string) => name.split(" ").slice(0, 2).map((w) => w[0]).join("").toUpperCase();

function sessionLabel(method: AuthMethod, expiresAt: number | undefined) {
  const base = method === "access" ? "Cloudflare Access" : method === "password" ? "Password session" : "Local dev session";
  if (!expiresAt) return base;
  const mins = Math.max(0, Math.round((expiresAt - Date.now()) / 60000));
  return `${base} · expires in ${mins >= 60 ? `${Math.round(mins / 60)} h` : `${mins} min`}`;
}

/** Nav shortcut hint: two small key caps (20px, design "Key Hint"). */
function KeyHint({ keys }: { keys: string[] }) {
  return (
    <span className="flex items-center gap-1" aria-hidden>
      {keys.map((k) => <Kbd key={k} className="h-5 min-w-4 rounded-sm px-1">{k}</Kbd>)}
    </span>
  );
}

const ShellContext = createContext<{ openMenu: () => void; email: string; initials: string }>({ openMenu: () => {}, email: "", initials: "" });

/**
 * Design: "Top Bar" (mobile, below md). 56px surface bar: menu button, title, optional count pill,
 * and `children` at the right (e.g. the icon-only Add button); without children the user's avatar shows.
 */
export function MobileBar({ title, count, heading, children }: { title: string; count?: number | null; heading?: boolean; children?: React.ReactNode }) {
  const { openMenu, email, initials: ini } = useContext(ShellContext);
  const Title = heading ? "h1" : "p";
  return (
    <div className="sticky top-0 z-30 -mx-4 mb-4 flex h-14 items-center gap-2 border-b bg-card px-3 md:hidden">
      <button type="button" onClick={openMenu} aria-label="Open menu" className="grid size-11 place-items-center rounded-control text-foreground outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring">
        <Menu className="size-5" />
      </button>
      <Title className="text-md font-semibold">{title}</Title>
      {typeof count === "number" && (
        <span className="inline-flex h-[22px] items-center rounded-full border bg-muted px-2 font-mono text-xs text-muted-foreground tabular">{count}</span>
      )}
      <div className="ml-auto flex items-center">
        {children ?? <Avatar seed={email}>{ini}</Avatar>}
      </div>
    </div>
  );
}

type Props = {
  email: string;
  method: AuthMethod;
  expiresAt?: number;
  defaultCollapsed?: boolean;
  children: React.ReactNode;
};

export function AppShell({ email, method, expiresAt, defaultCollapsed = false, children }: Props) {
  const pathname = usePathname();
  const router = useRouter();
  const { theme: current, setTheme } = useTheme();
  // next-themes can't know the theme on the server; only reflect it after hydration.
  const mounted = useSyncExternalStore(() => () => {}, () => true, () => false);
  const theme = mounted ? current : undefined;

  const [collapsed, setCollapsed] = useState(defaultCollapsed);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [prevPath, setPrevPath] = useState(pathname);
  if (prevPath !== pathname) { setPrevPath(pathname); setDrawerOpen(false); }
  const [session, setSession] = useState(() => (method === "dev" ? "Local dev session" : "Signed in"));
  const [, startTransition] = useTransition();
  const name = displayName(email);
  const ini = initials(name);
  const SessionIcon = method === "access" ? ShieldCheck : method === "password" ? KeyRound : Monitor;

  function toggleCollapsed() {
    const next = !collapsed;
    setCollapsed(next);
    document.cookie = `${SIDEBAR_COOKIE}=${next ? 1 : 0}; path=/; max-age=31536000; samesite=lax`;
  }

  const goPending = useRef(0);
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const el = e.target as HTMLElement;
      if (el.closest("input, textarea, select, [contenteditable=true], [role=dialog], [role=alertdialog], [role=menu]") || e.metaKey || e.ctrlKey || e.altKey) return;
      const k = e.key.toLowerCase();
      if (e.key === "?") { e.preventDefault(); setShortcutsOpen(true); return; }
      if (goPending.current && Date.now() - goPending.current < 1000) {
        goPending.current = 0;
        if (k === "d") { e.preventDefault(); router.push("/guide"); }
        else if (k === "t") { e.preventDefault(); router.push("/"); }
        return;
      }
      goPending.current = k === "g" ? Date.now() : 0;
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [router]);

  const avatar = <Avatar seed={email}>{ini}</Avatar>;

  /** Design: "User Menu". 264px, overlay radius; identity, session chip, then actions. */
  const userMenu = (trigger: React.ReactNode) => (
    <DropdownMenu onOpenChange={(open) => open && setSession(sessionLabel(method, expiresAt))}>
      {trigger}
      <DropdownMenuContent side="top" align="start" sideOffset={8} className="w-66 rounded-overlay p-2">
        <div className="flex flex-col gap-2 px-2 pt-1.5 pb-2">
          <div className="flex items-center gap-2">
            {avatar}
            <div className="min-w-0 leading-tight">
              <p className="truncate text-sm leading-tight font-semibold">{name}</p>
              <p className="mt-0.5 truncate text-xs leading-tight text-muted-foreground">{email}</p>
            </div>
          </div>
          <span className="inline-flex h-6 w-fit items-center gap-1.5 rounded-full bg-success-soft px-2 text-xs font-medium text-success-text">
            <SessionIcon className="size-[13px]" /> {session}
          </span>
        </div>
        <DropdownMenuSeparator className="-mx-2" />
        <DropdownMenuItem onClick={() => setShortcutsOpen(true)}><Keyboard /> Keyboard shortcuts <DropdownMenuShortcut>?</DropdownMenuShortcut></DropdownMenuItem>
        <DropdownMenuItem onClick={() => router.push("/guide")}><BookOpen /> Developer guide</DropdownMenuItem>
        <DropdownMenuSeparator className="-mx-2" />
        <DropdownMenuItem onClick={() => startTransition(() => logoutAction())}><LogOut /> Sign out</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );

  const isActive = (href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href));

  /** Design: "Sidebar" (240px) and, in the mobile drawer, the same body with 44px targets. */
  const sidebarBody = (drawer: boolean) => (
    <>
      <div className={cn("flex items-center gap-2 py-4 pr-2 pl-4", drawer && "py-4")}>
        <div className="grid size-8 shrink-0 place-items-center rounded-control bg-primary text-md font-bold tracking-[-0.5px] text-primary-foreground" aria-hidden>M</div>
        <div className="min-w-0 flex-1 leading-tight">
          <p className="truncate text-base leading-tight font-semibold">Media Ops</p>
          <p className="mt-0.5 text-xs leading-tight text-muted-foreground">Internal tool</p>
        </div>
        {drawer ? (
          <button type="button" onClick={() => setDrawerOpen(false)} aria-label="Close menu" className="grid size-11 place-items-center rounded-control text-muted-foreground outline-none hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring">
            <X className="size-5" />
          </button>
        ) : (
          <button type="button" onClick={toggleCollapsed} aria-label="Collapse sidebar" className="grid size-7 place-items-center rounded-control text-muted-foreground outline-none hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring">
            <PanelLeftClose className="size-4" />
          </button>
        )}
      </div>

      <nav className="flex flex-col gap-0.5 px-2 py-1" aria-label="Main">
        {nav.map(({ href, label, icon: Icon, keys }) => {
          const active = isActive(href);
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex items-center gap-2 rounded-control px-2 text-base font-medium text-muted-foreground outline-none transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring",
                drawer ? "h-11" : "h-9",
                active && "bg-accent font-semibold text-primary-soft-foreground hover:text-primary-soft-foreground",
              )}
            >
              <Icon className="size-4 shrink-0" />
              <span className="flex-1 truncate">{label}</span>
              <KeyHint keys={keys} />
            </Link>
          );
        })}
      </nav>

      <div className="mt-auto flex flex-col gap-2 border-t px-2 py-3">
        <div className={cn("flex gap-0.5 rounded-control border bg-muted", !drawer && "p-[3px]")} role="group" aria-label="Theme">
          {themes.map(({ value, icon: Icon, label }) => (
            <button
              key={value}
              type="button"
              onClick={() => setTheme(value)}
              aria-pressed={theme === value}
              className={cn(
                "flex flex-1 items-center justify-center gap-1 rounded-sm border border-transparent text-xs font-medium text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring",
                drawer ? "h-11" : "h-[26px]",
                theme === value && "border-border bg-background font-semibold text-foreground",
              )}
            >
              <Icon className="size-[13px]" /> {label}
            </button>
          ))}
        </div>

        {userMenu(
          <DropdownMenuTrigger
            aria-label="Account menu"
            className="flex w-full items-center gap-2 rounded-control px-2 py-1.5 text-left outline-none transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring aria-expanded:bg-accent"
          >
            {avatar}
            <span className="min-w-0 flex-1 leading-tight">
              <span className="block truncate text-sm leading-tight font-semibold">{name}</span>
              <span className="mt-0.5 block truncate text-xs leading-tight text-muted-foreground">{email}</span>
            </span>
            <ChevronsUpDown className="size-3.5 shrink-0 text-muted-foreground" />
          </DropdownMenuTrigger>,
        )}
      </div>
    </>
  );

  /** Design: "Rail" (collapsed sidebar, 56px): icons only, tooltips carry the labels. */
  const rail = (
    <div className="flex h-full flex-col items-center gap-2 pt-4 pb-3">
      <div className="grid size-8 shrink-0 place-items-center rounded-control bg-primary text-md font-bold tracking-[-0.5px] text-primary-foreground" aria-hidden>M</div>
      <Tooltip>
        <TooltipTrigger render={<button type="button" onClick={toggleCollapsed} aria-label="Expand sidebar" className="grid h-7 w-9 place-items-center rounded-control text-muted-foreground outline-none hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring" />}>
          <PanelLeftOpen className="size-4" />
        </TooltipTrigger>
        <TooltipContent side="right">Expand sidebar</TooltipContent>
      </Tooltip>
      <div className="h-px w-6 bg-border" />
      <nav className="flex flex-col items-center gap-2" aria-label="Main">
        {nav.map(({ href, label, icon: Icon, keys }) => {
          const active = isActive(href);
          return (
            <Tooltip key={href}>
              <TooltipTrigger
                render={
                  <Link
                    href={href}
                    aria-current={active ? "page" : undefined}
                    aria-label={label}
                    className={cn(
                      "grid size-9 place-items-center rounded-control text-muted-foreground outline-none transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring",
                      active && "bg-accent text-primary-soft-foreground hover:text-primary-soft-foreground",
                    )}
                  />
                }
              >
                <Icon className="size-[18px]" />
              </TooltipTrigger>
              <TooltipContent side="right" className="flex items-center gap-2">{label} <KeyHint keys={keys} /></TooltipContent>
            </Tooltip>
          );
        })}
      </nav>
      <div className="mt-auto flex flex-col items-center gap-2">
        <Tooltip>
          <TooltipTrigger
            render={
              <button
                type="button"
                aria-label={`Theme: ${theme ?? "system"}. Switch to ${theme === "dark" ? "light" : "dark"}`}
                onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
                className="grid size-9 place-items-center rounded-control border text-muted-foreground outline-none hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
              />
            }
          >
            {theme === "light" ? <Sun className="size-4" /> : <Moon className="size-4" />}
          </TooltipTrigger>
          <TooltipContent side="right">Theme</TooltipContent>
        </Tooltip>
        {userMenu(
          <DropdownMenuTrigger aria-label="Account menu" className="grid size-8 place-items-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring">
            {avatar}
          </DropdownMenuTrigger>,
        )}
      </div>
    </div>
  );

  return (
    <ShellContext.Provider value={{ openMenu: () => setDrawerOpen(true), email, initials: ini }}>
    <div className="flex min-h-screen flex-col md:flex-row">
      <aside className={cn("sticky top-0 hidden h-screen shrink-0 flex-col border-r border-sidebar-border bg-sidebar md:flex", collapsed ? "w-sidebar-collapsed" : "w-sidebar")}>
        {collapsed ? rail : sidebarBody(false)}
      </aside>

      <Sheet open={drawerOpen} onOpenChange={setDrawerOpen}>
        <SheetContent side="left" showCloseButton={false} className="w-[300px] gap-0 rounded-none border-0 border-r bg-sidebar p-0 data-[side=left]:w-[300px] md:hidden">
          <SheetTitle className="sr-only">Menu</SheetTitle>
          <SheetDescription className="sr-only">Navigation and account</SheetDescription>
          {sidebarBody(true)}
        </SheetContent>
      </Sheet>

      <main className="min-w-0 flex-1">{children}</main>

      <Dialog open={shortcutsOpen} onOpenChange={setShortcutsOpen}>
        <DialogContent showCloseButton={false} className="gap-0 overflow-hidden p-0 sm:max-w-[360px]">
          <div className="flex items-center gap-2 border-b py-4 pr-2 pl-5">
            <Keyboard className="size-4 text-muted-foreground" />
            <DialogTitle className="flex-1 text-md leading-tight font-semibold">Keyboard shortcuts</DialogTitle>
            <DialogClose render={<Button variant="ghost" size="icon-sm" className="rounded-control text-muted-foreground" />}>
              <X className="size-4" />
              <span className="sr-only">Close</span>
            </DialogClose>
          </div>
          <DialogDescription className="sr-only">Shortcuts work when you aren&apos;t typing in a field.</DialogDescription>
          <div className="flex flex-col gap-4 px-5 pt-4 pb-5">
            {SHORTCUTS.map(({ group, items }) => (
              <section key={group} className="flex flex-col gap-0.5">
                <h3 className="text-xs font-semibold tracking-caps text-muted-foreground uppercase">{group}</h3>
                <ul className="pt-1.5">
                  {items.map(([k, label]) => (
                    <li key={label} className="flex h-8 items-center gap-1 text-sm text-foreground">
                      <span className="flex-1">{label}</span>
                      {k.split(" ").map((x, i) => (
                        <span key={x} className="flex items-center gap-1">
                          {i > 0 && group === "Go to" && <span className="text-xs text-muted-foreground">then</span>}
                          <Kbd>{x}</Kbd>
                        </span>
                      ))}
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
          <p className="flex items-center gap-1.5 border-t bg-background px-5 py-2 text-xs text-muted-foreground">
            Press <Kbd>?</Kbd> anytime to open this list
          </p>
        </DialogContent>
      </Dialog>
    </div>
    </ShellContext.Provider>
  );
}
