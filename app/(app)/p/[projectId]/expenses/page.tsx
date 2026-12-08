"use client";

import { Suspense, use, useEffect, useMemo, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useInfiniteQuery } from "@tanstack/react-query";
import { format } from "date-fns";
import { AlertCircle, Filter, ReceiptText, Search, Trash2, X } from "lucide-react";
import { Badge, Button, Card, Dialog, EmptyState, Input, Skeleton } from "@/components/ui";
import { ExpenseCard } from "@/components/expense/expense-card";
import { ExpenseFilterFields, FILTER_KEYS, activeFilterCount, filtersToParams, type Filters } from "@/components/expense/expense-filters";
import { useProject, useVendors } from "@/lib/client/hooks";
import { api, qs } from "@/lib/client/api";
import type { Expense } from "@/lib/client/types";
import { formatMoney } from "@/lib/money";
import { useSync } from "@/components/sync-manager";
import { discardPending } from "@/lib/offline/syncQueue";
import { useDeleteExpense } from "@/lib/client/use-delete-expense";

type Page = { items: Expense[]; total: { amount: number; paid: number; pending: number; count: number }; page: number; pages: number };

function ExpensesList({ projectId }: { projectId: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();
  const { data: bundle, categoryById, memberById, canModify } = useProject(projectId);
  const { data: vendors = [] } = useVendors(projectId);
  const vendorById = useMemo(() => new Map(vendors.map((v) => [v._id, v])), [vendors]);
  const { pending } = useSync();
  const deleteExpense = useDeleteExpense(projectId);

  const filters: Filters = useMemo(() => {
    const f: Filters = {};
    for (const k of FILTER_KEYS) {
      const v = sp.get(k);
      if (v) f[k] = v;
    }
    return f;
  }, [sp]);
  const [search, setSearch] = useState(filters.q ?? "");
  const [sheetOpen, setSheetOpen] = useState(false);
  const [draft, setDraft] = useState<Filters>(filters);

  const setFilters = (f: Filters) => {
    const params = new URLSearchParams();
    for (const k of FILTER_KEYS) if (f[k]) params.set(k, f[k]!);
    router.replace(`${pathname}${params.size ? `?${params}` : ""}`, { scroll: false });
  };

  // Debounced search
  useEffect(() => {
    const t = setTimeout(() => {
      if ((filters.q ?? "") !== search) setFilters({ ...filters, q: search || undefined });
    }, 350);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);

  const query = useInfiniteQuery({
    queryKey: ["expenses", projectId, filters],
    queryFn: ({ pageParam }) => api<Page>(`/api/projects/${projectId}/expenses${qs({ ...filtersToParams(filters), page: pageParam, limit: 50 })}`),
    initialPageParam: 1,
    getNextPageParam: (last) => (last.page < last.pages ? last.page + 1 : undefined),
  });

  const items = useMemo(() => query.data?.pages.flatMap((p) => p.items) ?? [], [query.data]);
  const total = query.data?.pages[0]?.total;
  const projectPending = pending.filter((p) => p.projectId === projectId && p.kind !== "income");

  // Group by calendar day
  const groups = useMemo(() => {
    const map = new Map<string, Expense[]>();
    for (const e of items) {
      const key = e.date.slice(0, 10);
      map.set(key, [...(map.get(key) ?? []), e]);
    }
    return [...map.entries()];
  }, [items]);

  const nFilters = activeFilterCount(filters);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Expenses</h1>
      </div>

      <div className="flex gap-2">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search title, notes, vendor" className="pl-9" aria-label="Search expenses" />
        </div>
        <Button
          variant="outline"
          onClick={() => {
            setDraft(filters);
            setSheetOpen(true);
          }}
        >
          <Filter className="h-4 w-4" /> Filters {nFilters > 0 && <Badge tone="primary">{nFilters}</Badge>}
        </Button>
      </div>

      {nFilters > 0 && (
        <button onClick={() => setFilters({ q: filters.q })} className="inline-flex items-center gap-1 text-sm text-primary">
          <X className="h-4 w-4" /> Clear filters
        </button>
      )}

      {/* Running total of the filtered list */}
      <Card className="flex items-center justify-between bg-primary-soft">
        <div>
          <p className="text-sm text-muted-foreground">{nFilters || filters.q ? "Filtered total" : "Total"}</p>
          <p className="tabular text-2xl font-semibold">{total ? formatMoney(total.amount) : "—"}</p>
        </div>
        <div className="text-right text-sm">
          <p>{total?.count ?? 0} expenses</p>
          {total && total.pending > 0 && <p className="tabular text-muted-foreground">{formatMoney(total.pending)} unpaid</p>}
        </div>
      </Card>

      {projectPending.length > 0 && (
        <section className="space-y-2">
          <h2 className="text-sm font-medium text-muted-foreground">Waiting to sync</h2>
          {projectPending.map((p) => {
            const e = { ...(p.payload as unknown as Expense), _id: p.clientId, _pending: true };
            return (
              <div key={p.clientId}>
                <ExpenseCard expense={e} category={categoryById.get(e.categoryId)} vendor={e.vendorId ? vendorById.get(e.vendorId) : undefined} paidBy={memberById.get(e.paidBy)} />
                {p.lastError && (
                  <div className="mt-1 flex items-center justify-between gap-2 px-2 text-sm text-destructive">
                    <span className="inline-flex items-center gap-1">
                      <AlertCircle className="h-4 w-4" /> {p.lastError}
                    </span>
                    {p.rejected && (
                      <button onClick={() => confirm("Discard this offline expense?") && discardPending(p.clientId)} className="inline-flex items-center gap-1 underline">
                        <Trash2 className="h-3.5 w-3.5" /> Discard
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </section>
      )}

      {query.isLoading && (
        <div className="space-y-2">
          {Array.from({ length: 5 }, (_, i) => (
            <Skeleton key={i} className="h-20" />
          ))}
        </div>
      )}
      {query.error && <p className="text-destructive">{query.error.message}</p>}
      {query.data && items.length === 0 && (
        <EmptyState icon={<ReceiptText className="h-10 w-10" />} title={nFilters || filters.q ? "No expenses match" : "No expenses yet"}>
          {nFilters || filters.q ? "Try different filters." : "Tap the + button to add the first one."}
        </EmptyState>
      )}

      {groups.map(([day, list]) => (
        <section key={day}>
          <div className="mb-2 flex items-baseline justify-between px-1 text-sm">
            <h2 className="font-medium text-muted-foreground">{format(new Date(`${day}T12:00:00Z`), "EEE, d MMM yyyy")}</h2>
            <span className="tabular text-muted-foreground">{formatMoney(list.reduce((a, e) => a + e.amount, 0))}</span>
          </div>
          <div className="space-y-2">
            {list.map((e) => (
              <ExpenseCard
                key={e._id}
                expense={e}
                href={`/p/${projectId}/expenses/${e._id}`}
                category={categoryById.get(e.categoryId)}
                vendor={e.vendorId ? vendorById.get(e.vendorId) : undefined}
                paidBy={memberById.get(e.paidBy)}
                canModify={canModify(e)}
                onEdit={() => router.push(`/p/${projectId}/expenses/${e._id}?edit=1`)}
                onDelete={() => deleteExpense(e._id, e.title)}
              />
            ))}
          </div>
        </section>
      ))}

      {query.hasNextPage && (
        <Button variant="outline" className="w-full" onClick={() => query.fetchNextPage()} loading={query.isFetchingNextPage}>
          Load more
        </Button>
      )}

      <Dialog open={sheetOpen} onClose={() => setSheetOpen(false)} title="Filter expenses">
        <ExpenseFilterFields value={draft} onChange={setDraft} categories={bundle?.categories ?? []} members={bundle?.members ?? []} vendors={vendors} />
        <div className="mt-6 flex gap-2">
          <Button variant="outline" className="flex-1" onClick={() => setDraft({ q: filters.q })}>
            Reset
          </Button>
          <Button
            className="flex-1"
            onClick={() => {
              setFilters({ ...draft, q: filters.q });
              setSheetOpen(false);
            }}
          >
            Apply
          </Button>
        </div>
      </Dialog>
    </div>
  );
}

export default function ExpensesPage({ params }: { params: Promise<{ projectId: string }> }) {
  const { projectId } = use(params);
  return (
    <Suspense>
      <ExpensesList projectId={projectId} />
    </Suspense>
  );
}
