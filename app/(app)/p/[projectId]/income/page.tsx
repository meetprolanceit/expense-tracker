"use client";

import Link from "next/link";
import { use, useEffect, useMemo, useState } from "react";
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { HandCoins, Plus, Search, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { Badge, Button, Card, CardTitle, Chips, Dialog, EmptyState, Input, Select, Skeleton, cn } from "@/components/ui";
import { IncomeCard, SOURCE_ICON } from "@/components/income/income-card";
import { LoanBar } from "@/components/income/loan-bar";
import { SourceForm } from "@/components/income/source-form";
import { useProject, useSources } from "@/lib/client/hooks";
import { api, qs } from "@/lib/client/api";
import type { Income, IncomeStatsResponse } from "@/lib/client/types";
import { useSync } from "@/components/sync-manager";
import { formatMoney } from "@/lib/money";
import { INCOME_STATUS_LABELS, SOURCE_TYPE_LABELS, SOURCE_TYPES } from "@/lib/constants";

type Page = { items: Income[]; total: { received: number; pending: number; count: number }; page: number; pages: number };

export default function IncomePage({ params }: { params: Promise<{ projectId: string }> }) {
  const { projectId } = use(params);
  const qc = useQueryClient();
  const { can, memberById } = useProject(projectId);
  const { data: sources = [], isLoading: sourcesLoading } = useSources(projectId);
  const sourceById = useMemo(() => new Map(sources.map((s) => [s._id, s])), [sources]);
  const { pending } = useSync();
  const [tab, setTab] = useState<"people" | "entries">("people");
  const [addingSource, setAddingSource] = useState(false);
  const [search, setSearch] = useState("");
  const [q, setQ] = useState("");
  const [sourceId, setSourceId] = useState("");
  const [status, setStatus] = useState("");

  useEffect(() => {
    const t = setTimeout(() => setQ(search), 350);
    return () => clearTimeout(t);
  }, [search]);

  const stats = useQuery({
    queryKey: ["income-stats", projectId],
    queryFn: () => api<IncomeStatsResponse>(`/api/projects/${projectId}/income/stats`),
  });

  const filters = { q, sourceId, status };
  const list = useInfiniteQuery({
    queryKey: ["income", projectId, filters],
    queryFn: ({ pageParam }) => api<Page>(`/api/projects/${projectId}/income${qs({ ...filters, page: pageParam, limit: 50 })}`),
    initialPageParam: 1,
    getNextPageParam: (last) => (last.page < last.pages ? last.page + 1 : undefined),
    enabled: tab === "entries",
  });
  const items = useMemo(() => list.data?.pages.flatMap((p) => p.items) ?? [], [list.data]);
  const offline = pending.filter((p) => p.projectId === projectId && p.kind === "income");

  const createSource = useMutation({
    mutationFn: (body: unknown) => api(`/api/projects/${projectId}/sources`, { method: "POST", json: body }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["sources", projectId] });
      qc.invalidateQueries({ queryKey: ["income-stats", projectId] });
      setAddingSource(false);
      toast.success("Added");
    },
    onError: (e) => toast.error(e.message),
  });

  const s = stats.data;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-semibold">Money received</h1>
        <div className="flex gap-2">
          {can("manageSources") && (
            <Button size="sm" variant="outline" onClick={() => setAddingSource(true)}>
              <UserPlus className="h-4 w-4" /> Person / loan
            </Button>
          )}
          {can("createIncome") && (
            <Link href={`/p/${projectId}/income/new`}>
              <Button size="sm">
                <Plus className="h-4 w-4" /> Add money received
              </Button>
            </Link>
          )}
        </div>
      </div>

      {/* Summary */}
      {stats.isLoading || !s ? (
        <Skeleton className="h-24" />
      ) : (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Card>
            <p className="text-sm text-muted-foreground">Total received</p>
            <p className="tabular text-xl font-semibold text-green-700 dark:text-green-400">{formatMoney(s.totals.received)}</p>
            <p className="text-xs text-muted-foreground">{s.totals.count} entries</p>
          </Card>
          <Card>
            <p className="text-sm text-muted-foreground">Paid on expenses</p>
            <p className="tabular text-xl font-semibold">{formatMoney(s.paidOut)}</p>
          </Card>
          <Card>
            <p className="text-sm text-muted-foreground">Balance in hand</p>
            <p className={cn("tabular text-xl font-semibold", s.balance < 0 && "text-destructive")}>{formatMoney(s.balance)}</p>
            <p className="text-xs text-muted-foreground">{s.balance < 0 ? "spent more than received" : "received − paid"}</p>
          </Card>
          <Card>
            <p className="text-sm text-muted-foreground">Pending / not cleared</p>
            <p className="tabular text-xl font-semibold">{formatMoney(s.totals.pending)}</p>
            <p className="text-xs text-muted-foreground">not in balance yet</p>
          </Card>
        </div>
      )}

      {s && s.loans.length > 0 && (
        <Card>
          <CardTitle>Loans</CardTitle>
          <ul className="space-y-4">
            {s.loans.map((l) => (
              <li key={l.sourceId}>
                <Link href={`/p/${projectId}/income/sources/${l.sourceId}`} className="mb-1 block font-medium hover:text-primary">
                  {l.name} {l.bankName && <span className="text-sm font-normal text-muted-foreground">· {l.bankName}</span>}
                </Link>
                <LoanBar disbursed={l.disbursed} sanctioned={l.sanctioned} pending={l.pending} />
              </li>
            ))}
          </ul>
        </Card>
      )}

      {s && s.byType.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {s.byType.map((t) => {
            const Icon = SOURCE_ICON[t.type];
            return (
              <span key={t.type} className="inline-flex items-center gap-2 rounded-full border bg-card px-3 py-1.5 text-sm">
                <Icon className="h-4 w-4 text-muted-foreground" /> {SOURCE_TYPE_LABELS[t.type]}
                <span className="tabular font-semibold">{formatMoney(t.received)}</span>
              </span>
            );
          })}
        </div>
      )}

      <Chips
        options={[
          { value: "people", label: "People & loans" },
          { value: "entries", label: "All entries" },
        ]}
        value={tab}
        onChange={setTab}
      />

      {tab === "people" && (
        <>
          {sourcesLoading && <Skeleton className="h-40" />}
          {!sourcesLoading && sources.length === 0 && (
            <EmptyState icon={<HandCoins className="h-10 w-10" />} title="No money received yet">
              Add your construction loan, family members who gave money, or your own savings. Then record each payment you receive.
            </EmptyState>
          )}
          {SOURCE_TYPES.map((type) => {
            const group = sources.filter((x) => x.type === type);
            if (!group.length) return null;
            return (
              <section key={type}>
                <h2 className="mb-2 text-sm font-medium text-muted-foreground">{SOURCE_TYPE_LABELS[type]}</h2>
                <div className="grid gap-3 sm:grid-cols-2">
                  {group.map((src) => {
                    const Icon = SOURCE_ICON[src.type];
                    return (
                      <Link key={src._id} href={`/p/${projectId}/income/sources/${src._id}`}>
                        <Card className="h-full hover:shadow-md">
                          <div className="flex items-start gap-3">
                            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-green-100 text-green-800 dark:bg-green-950 dark:text-green-300">
                              <Icon className="h-5 w-5" />
                            </div>
                            <div className="min-w-0 flex-1">
                              <p className="truncate font-semibold">{src.name}</p>
                              <p className="truncate text-sm text-muted-foreground">
                                {[src.relation, src.bankName, `${src.count} entr${src.count === 1 ? "y" : "ies"}`].filter(Boolean).join(" · ")}
                              </p>
                            </div>
                            <div className="text-right">
                              <p className="tabular font-semibold">{formatMoney(src.received)}</p>
                              {src.pending > 0 && <Badge tone="warning">{formatMoney(src.pending)} pending</Badge>}
                            </div>
                          </div>
                          {src.type === "loan" && src.sanctionedAmount > 0 && (
                            <div className="mt-3">
                              <LoanBar disbursed={src.received} sanctioned={src.sanctionedAmount} />
                            </div>
                          )}
                        </Card>
                      </Link>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </>
      )}

      {tab === "entries" && (
        <div className="space-y-3">
          <div className="grid gap-2 sm:grid-cols-[1fr_auto_auto]">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search title, cheque no., person" className="pl-9" />
            </div>
            <Select value={sourceId} onChange={(e) => setSourceId(e.target.value)} aria-label="From">
              <option value="">Everyone</option>
              {sources.map((x) => (
                <option key={x._id} value={x._id}>
                  {x.name}
                </option>
              ))}
            </Select>
            <Select value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Status">
              <option value="">Any status</option>
              <option value="received">{INCOME_STATUS_LABELS.received}</option>
              <option value="pending">{INCOME_STATUS_LABELS.pending}</option>
            </Select>
          </div>

          {list.data && (
            <Card className="flex items-center justify-between bg-green-50 dark:bg-green-950/40">
              <div>
                <p className="text-sm text-muted-foreground">{q || sourceId || status ? "Filtered total received" : "Total received"}</p>
                <p className="tabular text-2xl font-semibold">{formatMoney(list.data.pages[0].total.received)}</p>
              </div>
              <div className="text-right text-sm">
                <p>{list.data.pages[0].total.count} entries</p>
                {list.data.pages[0].total.pending > 0 && <p className="tabular text-muted-foreground">{formatMoney(list.data.pages[0].total.pending)} pending</p>}
              </div>
            </Card>
          )}

          {offline.map((p) => {
            const e = { ...(p.payload as unknown as Income), _id: p.clientId, _pending: true };
            return (
              <div key={p.clientId}>
                <IncomeCard income={e} source={sourceById.get(e.sourceId)} receivedBy={memberById.get(e.receivedBy)} />
                {p.lastError && <p className="mt-1 px-2 text-sm text-destructive">{p.lastError}</p>}
              </div>
            );
          })}

          {list.isLoading && <Skeleton className="h-40" />}
          {list.data && items.length === 0 && <EmptyState title="No entries match">Try a different search or filter.</EmptyState>}
          {items.map((e, i) => {
            const day = e.date.slice(0, 10);
            const showDay = i === 0 || items[i - 1].date.slice(0, 10) !== day;
            return (
              <div key={e._id}>
                {showDay && <h3 className="mb-2 mt-3 px-1 text-sm font-medium text-muted-foreground">{format(new Date(`${day}T12:00:00Z`), "EEE, d MMM yyyy")}</h3>}
                <IncomeCard income={e} href={`/p/${projectId}/income/${e._id}`} source={sourceById.get(e.sourceId)} receivedBy={memberById.get(e.receivedBy)} />
              </div>
            );
          })}
          {list.hasNextPage && (
            <Button variant="outline" className="w-full" onClick={() => list.fetchNextPage()} loading={list.isFetchingNextPage}>
              Load more
            </Button>
          )}
        </div>
      )}

      <Dialog open={addingSource} onClose={() => setAddingSource(false)} title="Add person or loan">
        <SourceForm onSubmit={(b) => createSource.mutate(b)} saving={createSource.isPending} />
      </Dialog>
    </div>
  );
}
