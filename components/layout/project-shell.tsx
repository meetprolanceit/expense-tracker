"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  BarChart3,
  ChevronDown,
  CloudOff,
  HandCoins,
  Home,
  LayoutDashboard,
  List,
  Menu,
  Plus,
  RefreshCw,
  Settings,
  Store,
  Wallet,
} from "lucide-react";
import { Button, Dialog, Spinner, cn } from "@/components/ui";
import { useProject } from "@/lib/client/hooks";
import { useSync } from "@/components/sync-manager";
import { api, qs } from "@/lib/client/api";
import type { ProjectListItem } from "@/lib/client/types";

const NAV = [
  { href: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "expenses", label: "Expenses", icon: List },
  { href: "income", label: "Money received", icon: HandCoins },
  { href: "vendors", label: "Vendors", icon: Store },
  { href: "budget", label: "Budget", icon: Wallet },
  { href: "reports", label: "Reports", icon: BarChart3 },
  { href: "settings", label: "Settings", icon: Settings },
];

// Mobile bottom nav: 5 slots, the centre one is the big Add button; "More" opens the rest.
const MOBILE = [
  { href: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "expenses", label: "Expenses", icon: List },
  null,
  { href: "income", label: "Income", icon: HandCoins },
];
const MORE = NAV.filter((n) => !["dashboard", "expenses", "income"].includes(n.href));

function SyncBadge() {
  const { pending, online, syncing, syncNow } = useSync();
  if (online && pending.length === 0) return null;
  return (
    <button
      onClick={() => syncNow()}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium",
        online ? "bg-primary-soft text-primary" : "bg-muted text-muted-foreground",
      )}
      title={online ? "Tap to sync now" : "You are offline"}
    >
      {online ? <RefreshCw className={cn("h-3.5 w-3.5", syncing && "animate-spin")} /> : <CloudOff className="h-3.5 w-3.5" />}
      {!online && "Offline"}
      {pending.length > 0 && `${!online ? " · " : ""}${pending.length} pending sync`}
    </button>
  );
}

function ProjectSwitcher({ projectId, name }: { projectId: string; name?: string }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const router = useRouter();
  const { data } = useQuery({ queryKey: ["projects"], queryFn: () => api<ProjectListItem[]>("/api/projects"), enabled: open });
  useEffect(() => {
    const close = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false);
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);
  return (
    <div className="relative min-w-0" ref={ref}>
      <button onClick={() => setOpen((o) => !o)} className="flex min-w-0 items-center gap-1 rounded-lg px-1 py-1 hover:bg-muted">
        <span className="truncate text-lg font-semibold">{name ?? "…"}</span>
        <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground" />
      </button>
      {open && (
        <div className="absolute left-0 top-full z-40 mt-1 w-64 rounded-2xl border bg-card p-1 shadow-lg">
          {!data && <Spinner className="m-3" />}
          {data?.map((p) => (
            <button
              key={p._id}
              onClick={() => {
                setOpen(false);
                router.push(`/p/${p._id}/dashboard`);
              }}
              className={cn("block w-full truncate rounded-xl px-3 py-2 text-left hover:bg-muted", p._id === projectId && "font-semibold text-primary")}
            >
              {p.name}
            </button>
          ))}
          <Link href="/projects" className="block rounded-xl px-3 py-2 text-sm text-muted-foreground hover:bg-muted" onClick={() => setOpen(false)}>
            All houses / new house…
          </Link>
        </div>
      )}
    </div>
  );
}

/**
 * Once the project is open, quietly load the data behind the main tabs and warm their routes,
 * so switching pages shows content at once instead of a spinner. Fresh data is not refetched.
 */
function usePrefetchProject(projectId: string, ready: boolean) {
  const qc = useQueryClient();
  const router = useRouter();
  useEffect(() => {
    if (!ready) return;
    const base = `/api/projects/${projectId}`;
    const run = () => {
      const get = <T,>(key: unknown[], url: string) => qc.prefetchQuery({ queryKey: key, queryFn: () => api<T>(url) });
      void get(["stats", projectId], `${base}/stats`);
      void get(["income-stats", projectId], `${base}/income/stats`);
      void get(["vendors", projectId], `${base}/vendors`);
      void get(["sources", projectId], `${base}/sources`);
      void get(["activity", projectId], `${base}/activity?limit=10`);
      // Same key and first page as the Expenses list with no filters.
      void qc.prefetchInfiniteQuery({
        queryKey: ["expenses", projectId, {}],
        queryFn: ({ pageParam }) => api<{ page: number; pages: number }>(`${base}/expenses${qs({ page: pageParam, limit: 50 })}`),
        initialPageParam: 1,
        getNextPageParam: (last: { page: number; pages: number }) => (last.page < last.pages ? last.page + 1 : undefined),
      });
      for (const n of NAV) router.prefetch(`/p/${projectId}/${n.href}`);
    };
    // Let the current page finish its own requests first.
    const w = window as Window & { requestIdleCallback?: (cb: () => void) => number; cancelIdleCallback?: (id: number) => void };
    if (w.requestIdleCallback) {
      const id = w.requestIdleCallback(run);
      return () => w.cancelIdleCallback?.(id);
    }
    const t = setTimeout(run, 300);
    return () => clearTimeout(t);
  }, [projectId, ready, qc, router]);
}

export function ProjectShell({ projectId, children }: { projectId: string; children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { data, error, can } = useProject(projectId);
  usePrefetchProject(projectId, !!data);
  const base = `/p/${projectId}`;
  const isActive = (href: string) => pathname.startsWith(`${base}/${href}`) && !pathname.startsWith(`${base}/expenses/new`);
  const onIncome = pathname.startsWith(`${base}/income`) && can("createIncome");
  const [moreOpen, setMoreOpen] = useState(false);

  useEffect(() => {
    // Not a member (or project deleted): go back to the list.
    if (error && "status" in error && (error as { status: number }).status === 404) router.replace("/projects");
  }, [error, router]);

  return (
    <div className="min-h-dvh md:flex">
      {/* Desktop sidebar */}
      <aside className="no-print sticky top-0 hidden h-dvh w-60 shrink-0 flex-col border-r bg-card p-3 md:flex">
        <Link href="/projects" className="mb-4 flex items-center gap-2 px-2 py-2">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-primary-foreground">
            <Home className="h-5 w-5" />
          </div>
          <span className="font-semibold">House Expenses</span>
        </Link>
        {can("createExpense") && (
          <Button className="mb-2" onClick={() => router.push(`${base}/expenses/new`)}>
            <Plus className="h-5 w-5" /> Add expense
          </Button>
        )}
        {can("createIncome") && (
          <Button variant="outline" className="mb-4" onClick={() => router.push(`${base}/income/new`)}>
            <HandCoins className="h-5 w-5" /> Add money received
          </Button>
        )}
        <nav className="space-y-1">
          {NAV.map(({ href, label, icon: Icon }) => (
            <Link
              key={href}
              href={`${base}/${href}`}
              className={cn(
                "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm",
                isActive(href) ? "bg-primary-soft font-medium text-foreground" : "text-muted-foreground hover:bg-muted",
              )}
            >
              <Icon className="h-5 w-5" /> {label}
            </Link>
          ))}
        </nav>
      </aside>

      <div className="min-w-0 flex-1">
        <header className="no-print sticky top-0 z-30 flex h-14 items-center justify-between gap-2 border-b bg-background/90 px-4 backdrop-blur">
          <ProjectSwitcher projectId={projectId} name={data?.project.name} />
          <SyncBadge />
        </header>
        <main className="mx-auto max-w-6xl p-4 pb-28 md:pb-8">{children}</main>
      </div>

      {/* Mobile bottom nav */}
      <nav className="no-print pb-safe fixed inset-x-0 bottom-0 z-40 border-t bg-card md:hidden">
        <div className="grid h-16 grid-cols-5">
          {MOBILE.map((item, i) =>
            item ? (
              <Link
                key={item.href}
                href={`${base}/${item.href}`}
                className={cn("flex flex-col items-center justify-center gap-0.5 text-[11px]", isActive(item.href) ? "text-primary" : "text-muted-foreground")}
              >
                <item.icon className="h-5 w-5" />
                {item.label}
              </Link>
            ) : (
              <div key={i} className="flex items-center justify-center">
                {can("createExpense") ? (
                  // On the income pages the big + adds money received; everywhere else, an expense.
                  <Link
                    href={onIncome ? `${base}/income/new` : `${base}/expenses/new`}
                    aria-label={onIncome ? "Add money received" : "Add expense"}
                    className={cn(
                      "-mt-6 flex h-14 w-14 items-center justify-center rounded-full text-white shadow-lg ring-4 ring-background",
                      onIncome ? "bg-green-600" : "bg-primary text-primary-foreground",
                    )}
                  >
                    <Plus className="h-7 w-7" />
                  </Link>
                ) : (
                  <Link href={`${base}/vendors`} className="flex flex-col items-center gap-0.5 text-[11px] text-muted-foreground">
                    <Store className="h-5 w-5" /> Vendors
                  </Link>
                )}
              </div>
            ),
          )}
          <button
            onClick={() => setMoreOpen(true)}
            className={cn("flex flex-col items-center justify-center gap-0.5 text-[11px]", MORE.some((m) => isActive(m.href)) ? "text-primary" : "text-muted-foreground")}
          >
            <Menu className="h-5 w-5" /> More
          </button>
        </div>
      </nav>

      <Dialog open={moreOpen} onClose={() => setMoreOpen(false)} title="More">
        <div className="grid grid-cols-2 gap-2">
          {MORE.map(({ href, label, icon: Icon }) => (
            <Link
              key={href}
              href={`${base}/${href}`}
              onClick={() => setMoreOpen(false)}
              className={cn("flex items-center gap-3 rounded-2xl border p-4", isActive(href) && "border-primary bg-primary-soft")}
            >
              <Icon className="h-5 w-5" /> {label}
            </Link>
          ))}
        </div>
      </Dialog>
    </div>
  );
}
