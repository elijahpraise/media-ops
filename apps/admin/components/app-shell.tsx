"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useRef, useState, useSyncExternalStore, useTransition } from "react";
import { useTheme } from "next-themes";
import { BookOpen, Building2, ChevronsUpDown, CircleCheck, Keyboard, Laptop, LogOut, Moon, Menu, PanelLeftClose, PanelLeftOpen, Sun } from "lucide-react";
import { cn } from "@/lib/utils";
import { logoutAction } from "@/lib/auth-actions";
import type { AuthMethod } from "@/lib/access";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuShortcut, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

const SIDEBAR_COOKIE = "media_ops_sidebar";

const nav = [
  { href: "/", label: "Tenants", icon: Building2, keys: "G T" },
  { href: "/guide", label: "Developer guide", icon: BookOpen, keys: "G D" },
];

const themes = [
  { value: "light", icon: Sun, label: "Light" },
  { value: "dark", icon: Moon, label: "Dark" },
  { value: "system", icon: Laptop, label: "System" },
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

function Kbd({ children }: { children: React.ReactNode }) {
  return <kbd className="inline-flex h-5 min-w-5 items-center justify-center rounded-sm border bg-muted px-1.5 font-mono text-2xs text-muted-foreground">{children}</kbd>;
}

function authLabel(method: AuthMethod, expiresAt: number | undefined) {
  const base = method === "access" ? "Cloudflare Access" : method === "password" ? "Password session" : "Local dev session";
  if (!expiresAt) return base;
  const mins = Math.max(0, Math.round((expiresAt - Date.now()) / 60000));
  return `${base} · expires in ${mins >= 60 ? `${Math.round(mins / 60)} h` : `${mins} min`}`;
}

const ShellContext = createContext<{ openMenu: () => void; initials: string }>({ openMenu: () => {}, initials: "" });

/** Top bar shown below md. `children` sits at the right (e.g. the Add button); without it the avatar shows. */
export function MobileBar({ title, count, heading, children }: { title: string; count?: number | null; heading?: boolean; children?: React.ReactNode }) {
  const { openMenu, initials: ini } = useContext(ShellContext);
  return (
    <div className="sticky top-0 z-30 -mx-4 mb-4 flex h-13 items-center gap-2.5 border-b bg-background px-4 md:hidden">
      <button type="button" onClick={openMenu} aria-label="Open menu" className="-ml-2 grid size-9 place-items-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground">
        <Menu className="size-[18px]" />
      </button>
      {heading ? <h1 className="text-base font-semibold tracking-tight">{title}</h1> : <p className="text-base font-semibold tracking-tight">{title}</p>}
      {typeof count === "number" && <span className="inline-flex h-[18px] items-center rounded-full bg-muted px-1.5 text-xs text-muted-foreground tabular">{count}</span>}
      <div className="ml-auto flex items-center">
        {children ?? <span className="grid size-7 place-items-center rounded-full bg-primary-soft text-2xs font-semibold text-primary-soft-foreground">{ini}</span>}
      </div>
    </div>
  );
}

type Props = {
  email: string;
  method: AuthMethod;
  expiresAt?: number;
  workerHost?: string;
  defaultCollapsed?: boolean;
  children: React.ReactNode;
};

export function AppShell({ email, method, expiresAt, workerHost, defaultCollapsed = false, children }: Props) {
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
  const [expiry, setExpiry] = useState(() => (method === "dev" ? "Local dev session" : "Signed in"));
  const [, startTransition] = useTransition();
  const name = displayName(email);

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

  const userMenu = (trigger: React.ReactNode) => (
    <DropdownMenu onOpenChange={(open) => open && setExpiry(authLabel(method, expiresAt))}>
      {trigger}
      <DropdownMenuContent side="top" align="start" sideOffset={8} className="w-60">
        <div className="flex flex-col gap-1.5 px-2 pt-2 pb-2.5">
          <p className="text-sm font-medium">{name}</p>
          <p className="truncate text-xs text-muted-foreground">{email}</p>
          <span className="inline-flex h-5 w-fit items-center gap-1 rounded-sm bg-background px-1.5 text-2xs text-muted-foreground">
            <CircleCheck className="size-3 text-success" /> {expiry}
          </span>
          {workerHost && <p className="truncate text-2xs text-subtle-foreground" title={`Signing worker: ${workerHost}`}>Worker: {workerHost}</p>}
        </div>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={() => setShortcutsOpen(true)}><Keyboard /> Keyboard shortcuts <DropdownMenuShortcut>?</DropdownMenuShortcut></DropdownMenuItem>
        <DropdownMenuItem onClick={() => router.push("/guide")}><BookOpen /> Developer guide <DropdownMenuShortcut>G D</DropdownMenuShortcut></DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={() => startTransition(() => logoutAction())}><LogOut /> Sign out</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );

  const avatar = (
    <span className="grid size-7 shrink-0 place-items-center rounded-full bg-primary-soft text-2xs font-semibold text-primary-soft-foreground">{initials(name)}</span>
  );

  const sidebarBody = (drawer: boolean) => {
    const rail = collapsed && !drawer;
    return (
      <>
        <div className={cn("flex h-14 items-center gap-2.5", rail ? "justify-center" : "pr-2 pl-4")}>
          <div className="grid size-6 shrink-0 place-items-center rounded-md bg-primary text-2xs font-bold text-primary-foreground">M</div>
          <div className={cn("min-w-0 flex-1 leading-tight", rail && "hidden")}>
            <p className="truncate text-sm font-semibold tracking-tight">Media Ops</p>
            <p className="text-2xs text-subtle-foreground">Internal tool</p>
          </div>
          {!rail && !drawer && (
            <button type="button" onClick={toggleCollapsed} aria-label="Collapse sidebar" className="grid size-7 place-items-center rounded-md text-subtle-foreground hover:bg-sidebar-accent hover:text-foreground">
              <PanelLeftClose className="size-4" />
            </button>
          )}
        </div>

        <nav className={cn("flex flex-col gap-0.5 px-2 pt-1", rail && "items-center")} aria-label="Main">
          {rail && (
            <>
              <Tooltip>
                <TooltipTrigger render={<button type="button" onClick={toggleCollapsed} aria-label="Expand sidebar" className="grid h-8 w-10 place-items-center rounded-md text-subtle-foreground hover:bg-sidebar-accent hover:text-foreground" />}>
                  <PanelLeftOpen className="size-4" />
                </TooltipTrigger>
                <TooltipContent side="right">Expand</TooltipContent>
              </Tooltip>
              <div className="my-1 h-px w-6 bg-border" />
            </>
          )}
          {nav.map(({ href, label, icon: Icon, keys }) => {
            const active = href === "/" ? pathname === "/" : pathname.startsWith(href);
            const link = (
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                aria-label={rail ? label : undefined}
                className={cn(
                  "flex h-8 items-center gap-2.5 rounded-md px-2.5 text-sm text-muted-foreground transition-colors hover:bg-sidebar-accent hover:text-foreground",
                  rail && "h-9 w-10 justify-center px-0",
                  active && "bg-sidebar-accent text-foreground",
                )}
              />
            );
            const content = (
              <>
                <Icon className="size-4 shrink-0" />
                <span className={cn(rail && "hidden")}>{label}</span>
              </>
            );
            return rail ? (
              <Tooltip key={href}>
                <TooltipTrigger render={link}>{content}</TooltipTrigger>
                <TooltipContent side="right" className="flex">{label} <Kbd>{keys}</Kbd></TooltipContent>
              </Tooltip>
            ) : (
              <Link
                key={href}
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex h-8 items-center gap-2.5 rounded-md px-2.5 text-sm text-muted-foreground transition-colors hover:bg-sidebar-accent hover:text-foreground",
                  active && "bg-sidebar-accent text-foreground",
                )}
              >
                {content}
              </Link>
            );
          })}
        </nav>

        <div className={cn("mt-auto flex flex-col gap-2 p-2 pb-3", rail && "items-center")}>
          {rail ? (
            <Tooltip>
              <TooltipTrigger
                render={
                  <button
                    type="button"
                    aria-label="Change theme"
                    onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
                    className="grid h-8 w-10 place-items-center rounded-md text-muted-foreground hover:bg-sidebar-accent hover:text-foreground"
                  />
                }
              >
                {theme === "light" ? <Sun className="size-3.5" /> : <Moon className="size-3.5" />}
              </TooltipTrigger>
              <TooltipContent side="right">Theme</TooltipContent>
            </Tooltip>
          ) : (
            <div className="flex rounded-md border border-border bg-background p-0.5" role="group" aria-label="Theme">
              {themes.map(({ value, icon: Icon, label }) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setTheme(value)}
                  aria-pressed={theme === value}
                  className={cn(
                    "flex h-6 flex-1 items-center justify-center gap-1.5 rounded-sm text-xs text-subtle-foreground transition-colors hover:text-foreground",
                    theme === value && "bg-accent text-foreground",
                  )}
                >
                  <Icon className="size-3.5" /> {label}
                </button>
              ))}
            </div>
          )}

          {userMenu(
            <DropdownMenuTrigger
              aria-label="Account menu"
              className={cn(
                "flex items-center gap-2.5 rounded-md text-left transition-colors hover:bg-sidebar-accent",
                rail ? "size-10 justify-center" : "h-11 w-full px-2",
              )}
            >
              {avatar}
              {!rail && (
                <>
                  <span className="min-w-0 flex-1 leading-tight">
                    <span className="block truncate text-sm font-medium">{name}</span>
                    <span className="block truncate text-2xs text-subtle-foreground">{email}</span>
                  </span>
                  <ChevronsUpDown className="size-3.5 shrink-0 text-subtle-foreground" />
                </>
              )}
            </DropdownMenuTrigger>,
          )}
        </div>
      </>
    );
  };

  return (
    <ShellContext.Provider value={{ openMenu: () => setDrawerOpen(true), initials: initials(name) }}>
    <div className="flex min-h-screen flex-col md:flex-row">
      <aside className={cn("sticky top-0 hidden h-screen shrink-0 flex-col border-r border-sidebar-border bg-sidebar md:flex", collapsed ? "w-14" : "w-sidebar")}>
        {sidebarBody(false)}
      </aside>

      <Sheet open={drawerOpen} onOpenChange={setDrawerOpen}>
        <SheetContent side="left" className="w-[280px] gap-0 bg-sidebar p-0 data-[side=left]:w-[280px] md:hidden">
          <SheetTitle className="sr-only">Menu</SheetTitle>
          <SheetDescription className="sr-only">Navigation and account</SheetDescription>
          {sidebarBody(true)}
        </SheetContent>
      </Sheet>

      <main className="min-w-0 flex-1">{children}</main>

      <Dialog open={shortcutsOpen} onOpenChange={setShortcutsOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Keyboard shortcuts</DialogTitle>
            <DialogDescription>Shortcuts work when you aren&apos;t typing in a field.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            {SHORTCUTS.map(({ group, items }) => (
              <div key={group}>
                <p className="mb-1.5 text-2xs font-medium tracking-caps text-subtle-foreground uppercase">{group}</p>
                <ul className="space-y-1.5">
                  {items.map(([k, label]) => (
                    <li key={label} className="flex items-center justify-between text-sm">
                      <span className="text-muted-foreground">{label}</span>
                      <span className="flex gap-1">{k.split(" ").map((x) => <Kbd key={x}>{x}</Kbd>)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </DialogContent>
      </Dialog>
    </div>
    </ShellContext.Provider>
  );
}
