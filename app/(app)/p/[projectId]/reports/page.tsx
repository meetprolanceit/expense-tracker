"use client";

import { use, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { format } from "date-fns";
import { FileSpreadsheet, FileText, Printer } from "lucide-react";
import { Button, Card, CardTitle, Skeleton } from "@/components/ui";
import { ExpenseFilterFields, filtersToParams, type Filters } from "@/components/expense/expense-filters";
import { useProject, useVendors } from "@/lib/client/hooks";
import { api, qs } from "@/lib/client/api";
import type { IncomeStatsResponse, StatsResponse } from "@/lib/client/types";
import { formatMoney } from "@/lib/money";
import { PAYMENT_MODE_LABELS, SOURCE_TYPE_LABELS } from "@/lib/constants";

function GroupTable({ title, rows, total }: { title: string; rows: { label: string; amount: number; extra?: string }[]; total: number }) {
  if (!rows.length) return null;
  return (
    <Card className="break-inside-avoid">
      <CardTitle>{title}</CardTitle>
      <table className="w-full text-sm">
        <tbody>
          {rows.map((r) => (
            <tr key={r.label} className="border-b last:border-0">
              <td className="py-2">{r.label}</td>
              {r.extra !== undefined && <td className="tabular py-2 text-right text-muted-foreground">{r.extra}</td>}
              <td className="tabular py-2 text-right text-muted-foreground">{total ? `${Math.round((r.amount / total) * 100)}%` : ""}</td>
              <td className="tabular py-2 pl-3 text-right font-medium">{formatMoney(r.amount)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr className="border-t-2 font-semibold">
            <td className="py-2">Total</td>
            {rows[0].extra !== undefined && <td />}
            <td />
            <td className="tabular py-2 text-right">{formatMoney(rows.reduce((a, r) => a + r.amount, 0))}</td>
          </tr>
        </tfoot>
      </table>
    </Card>
  );
}

export default function ReportsPage({ params }: { params: Promise<{ projectId: string }> }) {
  const { projectId } = use(params);
  const { data: bundle } = useProject(projectId);
  const { data: vendors = [] } = useVendors(projectId);
  const [filters, setFilters] = useState<Filters>({});
  const query = qs(filtersToParams(filters));

  const { data: s, isLoading } = useQuery({
    queryKey: ["stats", projectId, "report", filters],
    queryFn: () => api<StatsResponse>(`/api/projects/${projectId}/stats${query || "?all=1"}`),
  });

  // Money received follows only the date range; the other filters are expense-specific.
  const incRange = filtersToParams({ from: filters.from, to: filters.to });
  const { data: inc } = useQuery({
    queryKey: ["income-stats", projectId, "report", incRange],
    queryFn: () => api<IncomeStatsResponse>(`/api/projects/${projectId}/income/stats${qs(incRange)}`),
  });

  const exportUrl = (fmt: "xlsx" | "pdf") => `/api/projects/${projectId}/export${qs({ ...filtersToParams(filters), format: fmt })}`;
  const total = s?.totals.amount ?? 0;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-semibold">Reports</h1>
        <div className="no-print flex flex-wrap gap-2">
          <a href={exportUrl("xlsx")}>
            <Button variant="outline" size="sm">
              <FileSpreadsheet className="h-4 w-4" /> Excel
            </Button>
          </a>
          <a href={exportUrl("pdf")}>
            <Button variant="outline" size="sm">
              <FileText className="h-4 w-4" /> PDF
            </Button>
          </a>
          <Button variant="outline" size="sm" onClick={() => window.print()}>
            <Printer className="h-4 w-4" /> Print
          </Button>
        </div>
      </div>

      <Card className="no-print">
        <ExpenseFilterFields value={filters} onChange={setFilters} categories={bundle?.categories ?? []} members={bundle?.members ?? []} vendors={vendors} />
      </Card>

      {/* Printed header */}
      <div className="hidden print:block">
        <h2 className="text-xl font-semibold">{bundle?.project.name} — Expense summary</h2>
        <p className="text-sm">
          {filters.from || filters.to ? `${filters.from ?? "…"} to ${filters.to ?? "…"}` : "All time"} · printed {format(new Date(), "d MMM yyyy")}
        </p>
      </div>

      {isLoading || !s ? (
        <Skeleton className="h-64" />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Card>
              <p className="text-sm text-muted-foreground">Grand total</p>
              <p className="tabular text-xl font-semibold">{formatMoney(total)}</p>
            </Card>
            <Card>
              <p className="text-sm text-muted-foreground">Paid</p>
              <p className="tabular text-xl font-semibold">{formatMoney(s.totals.paid)}</p>
            </Card>
            <Card>
              <p className="text-sm text-muted-foreground">Pending</p>
              <p className="tabular text-xl font-semibold">{formatMoney(s.totals.pending)}</p>
            </Card>
            <Card>
              <p className="text-sm text-muted-foreground">Expenses</p>
              <p className="tabular text-xl font-semibold">{s.totals.count}</p>
            </Card>
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            <GroupTable title="By category" total={total} rows={s.byCategory.filter((c) => c.amount > 0).map((c) => ({ label: c.name, amount: c.amount, extra: `${c.count}` }))} />
            <GroupTable title="By phase" total={total} rows={s.byPhase.filter((p) => p.amount > 0).sort((a, b) => b.amount - a.amount).map((p) => ({ label: p.phase, amount: p.amount }))} />
            <GroupTable title="By family member (paid by)" total={total} rows={s.byMember.map((m) => ({ label: m.name, amount: m.amount, extra: `${m.count}` }))} />
            <GroupTable
              title="By month"
              total={total}
              rows={[...s.byMonth].reverse().map((m) => ({ label: format(new Date(`${m.month}-01T12:00:00`), "MMMM yyyy"), amount: m.amount }))}
            />
            <GroupTable title="By vendor" total={total} rows={s.byVendor.map((v) => ({ label: v.name, amount: v.amount, extra: v.pending ? `${formatMoney(v.pending)} due` : "" }))} />
            <GroupTable
              title="By payment mode"
              total={total}
              rows={s.byPaymentMode.sort((a, b) => b.amount - a.amount).map((p) => ({ label: PAYMENT_MODE_LABELS[p.mode] ?? p.mode, amount: p.amount }))}
            />
          </div>
        </>
      )}

      {inc && inc.totals.count > 0 && (
        <section className="space-y-4 break-before-page">
          <h2 className="text-xl font-semibold">Money received</h2>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
            <Card>
              <p className="text-sm text-muted-foreground">Received</p>
              <p className="tabular text-xl font-semibold">{formatMoney(inc.totals.received)}</p>
            </Card>
            <Card>
              <p className="text-sm text-muted-foreground">Pending / not cleared</p>
              <p className="tabular text-xl font-semibold">{formatMoney(inc.totals.pending)}</p>
            </Card>
            <Card>
              <p className="text-sm text-muted-foreground">Received − paid (this period)</p>
              <p className="tabular text-xl font-semibold">{formatMoney(inc.totals.received - (s?.totals.paid ?? 0))}</p>
            </Card>
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            <GroupTable
              title="By person / loan"
              total={inc.totals.received}
              rows={inc.bySource.map((b) => ({ label: b.name, amount: b.received, extra: b.pending ? `${formatMoney(b.pending)} pending` : "" }))}
            />
            <GroupTable title="By type" total={inc.totals.received} rows={inc.byType.map((t) => ({ label: SOURCE_TYPE_LABELS[t.type], amount: t.received }))} />
            <GroupTable title="Received by (family member)" total={inc.totals.received} rows={inc.byMember.map((m) => ({ label: m.name, amount: m.amount, extra: `${m.count}` }))} />
            <GroupTable
              title="By month"
              total={inc.totals.received}
              rows={[...inc.byMonth].reverse().map((m) => ({ label: format(new Date(`${m.month}-01T12:00:00`), "MMMM yyyy"), amount: m.amount }))}
            />
          </div>
        </section>
      )}
    </div>
  );
}
