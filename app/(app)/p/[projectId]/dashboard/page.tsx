"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { use } from "react";
import { useQuery } from "@tanstack/react-query";
import { formatDistanceToNow } from "date-fns";
import { CalendarDays, IndianRupee, PiggyBank, Plus, Wallet } from "lucide-react";
import { Button, Card, CardTitle, EmptyState, Skeleton } from "@/components/ui";
import { BudgetBar } from "@/components/dashboard/budget-bar";
import { ExpenseCard } from "@/components/expense/expense-card";
import { MoneySummary } from "@/components/income/money-summary";
import { useProject } from "@/lib/client/hooks";
import { api } from "@/lib/client/api";
import type { Activity, StatsResponse } from "@/lib/client/types";
import { formatMoney, percentUsed } from "@/lib/money";

// The chart library is large; load it after the numbers are on screen.
const chartLoading = () => <Skeleton className="h-56 w-full" />;
const CategoryDonut = dynamic(() => import("@/components/dashboard/charts").then((m) => m.CategoryDonut), { ssr: false, loading: chartLoading });
const MonthlyBar = dynamic(() => import("@/components/dashboard/charts").then((m) => m.MonthlyBar), { ssr: false, loading: chartLoading });
const RankedBars = dynamic(() => import("@/components/dashboard/charts").then((m) => m.RankedBars), { ssr: false, loading: chartLoading });

const ENTITY_LABEL: Record<string, string> = { income: "money received", source: "person / loan", member: "" };
const ACTION_LABEL: Record<string, string> = { created: "added", role_changed: "changed role of" };
/** e.g. "added money received", "deleted expense", "joined". */
function activityText(action: string, entity: string) {
  return `${ACTION_LABEL[action] ?? action.replace("_", " ")} ${ENTITY_LABEL[entity] ?? entity}`.trim();
}

function Stat({ icon, label, value, sub }: { icon: React.ReactNode; label: string; value: string; sub?: string }) {
  return (
    <Card className="p-4">
      <div className="mb-2 flex items-center gap-2 text-sm text-muted-foreground">
        {icon}
        {label}
      </div>
      <p className="tabular text-xl font-semibold sm:text-2xl">{value}</p>
      {sub && <p className="mt-0.5 text-xs text-muted-foreground">{sub}</p>}
    </Card>
  );
}

export default function DashboardPage({ params }: { params: Promise<{ projectId: string }> }) {
  const { projectId } = use(params);
  const { data: bundle, categoryById, memberById, can } = useProject(projectId);
  const stats = useQuery({
    queryKey: ["stats", projectId],
    queryFn: () => api<StatsResponse>(`/api/projects/${projectId}/stats`),
  });
  const activity = useQuery({
    queryKey: ["activity", projectId],
    queryFn: () => api<Activity[]>(`/api/projects/${projectId}/activity?limit=10`),
  });

  if (stats.isLoading || !bundle) {
    return (
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} className="h-24" />
          ))}
        </div>
        <Skeleton className="h-64" />
      </div>
    );
  }
  if (stats.error || !stats.data) return <p className="text-destructive">{stats.error?.message}</p>;
  const s = stats.data;
  const budget = s.totalBudget;
  const remaining = budget - s.totals.amount;

  if (s.totals.count === 0) {
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-semibold">Dashboard</h1>
        <EmptyState icon={<IndianRupee className="h-10 w-10" />} title="No expenses yet">
          <p className="mb-4">Add the first expense and the totals, charts and budget tracking appear here.</p>
          {can("createExpense") && (
            <Link href={`/p/${projectId}/expenses/new`}>
              <Button>
                <Plus className="h-5 w-5" /> Add expense
              </Button>
            </Link>
          )}
        </EmptyState>
        <MoneySummary projectId={projectId} />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Dashboard</h1>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat icon={<IndianRupee className="h-4 w-4" />} label="Total spent" value={formatMoney(s.totals.amount)} sub={`${s.totals.count} expenses`} />
        <Stat
          icon={<PiggyBank className="h-4 w-4" />}
          label="Remaining budget"
          value={budget ? formatMoney(remaining) : "No budget"}
          sub={budget ? `of ${formatMoney(budget)}` : undefined}
        />
        <Stat icon={<CalendarDays className="h-4 w-4" />} label="This month" value={formatMoney(s.thisMonth.amount)} sub={`${s.thisMonth.count} expenses`} />
        <Stat
          icon={<Wallet className="h-4 w-4" />}
          label="Unpaid / pending"
          value={formatMoney(s.totals.pending)}
          sub={s.totals.pending ? "owed to vendors" : "all paid"}
        />
      </div>

      {budget > 0 ? (
        <Card>
          <CardTitle>Budget used: {percentUsed(s.totals.amount, budget)}%</CardTitle>
          <BudgetBar spent={s.totals.amount} budget={budget} label="Total budget" />
        </Card>
      ) : (
        can("manageProject") && (
          <Card className="flex items-center justify-between gap-3">
            <p className="text-sm text-muted-foreground">Set a budget to see how much is left and get warnings at 80% and 100%.</p>
            <Link href={`/p/${projectId}/budget`}>
              <Button size="sm" variant="outline">Set budget</Button>
            </Link>
          </Card>
        )
      )}

      <MoneySummary projectId={projectId} />

      <div className="grid gap-4 lg:grid-cols-2 [&>*]:min-w-0">
        <Card>
          <CardTitle>Spending by category</CardTitle>
          <CategoryDonut data={s.byCategory} />
        </Card>
        <Card>
          <CardTitle>Spending by month</CardTitle>
          <MonthlyBar data={s.byMonth} />
        </Card>
        <Card>
          <CardTitle>Who paid how much</CardTitle>
          <RankedBars rows={s.byMember.map((m) => ({ key: m.userId, label: m.name, amount: m.amount, sub: `${m.count}` }))} />
        </Card>
        <Card>
          <CardTitle action={<Link href={`/p/${projectId}/vendors`} className="text-sm text-primary">All vendors</Link>}>
            Pending payments to vendors
          </CardTitle>
          {s.byVendor.filter((v) => v.pending > 0).length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">Nothing pending. All vendors are paid.</p>
          ) : (
            <ul className="divide-y text-sm">
              {s.byVendor
                .filter((v) => v.pending > 0)
                .slice(0, 6)
                .map((v) => (
                  <li key={v.vendorId}>
                    <Link href={`/p/${projectId}/vendors/${v.vendorId}`} className="flex justify-between py-2.5 hover:text-primary">
                      <span>{v.name}</span>
                      <span className="tabular font-medium">{formatMoney(v.pending)}</span>
                    </Link>
                  </li>
                ))}
            </ul>
          )}
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2 [&>*]:min-w-0">
        <Card>
          <CardTitle action={<Link href={`/p/${projectId}/expenses`} className="text-sm text-primary">See all</Link>}>Recent expenses</CardTitle>
          <div className="space-y-2">
            {s.recent.map((e) => (
              <ExpenseCard key={e._id} expense={e} href={`/p/${projectId}/expenses/${e._id}`} category={categoryById.get(e.categoryId)} paidBy={memberById.get(e.paidBy)} />
            ))}
          </div>
        </Card>
        <Card>
          <CardTitle>Activity</CardTitle>
          <ul className="space-y-3 text-sm">
            {activity.data?.map((a) => (
              <li key={a._id} className="flex justify-between gap-3">
                <span>
                  <span className="font-medium">{a.userName}</span> {activityText(a.action, a.entity)}
                  {typeof a.meta?.label === "string" && <span className="text-muted-foreground"> · {a.meta.label}</span>}
                </span>
                <span className="shrink-0 text-xs text-muted-foreground">{formatDistanceToNow(new Date(a.createdAt), { addSuffix: true })}</span>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </div>
  );
}
