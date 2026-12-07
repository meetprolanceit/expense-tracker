"use client";

import { use, useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button, Card, CardTitle, Input, Skeleton } from "@/components/ui";
import { BudgetBar } from "@/components/dashboard/budget-bar";
import { useProject } from "@/lib/client/hooks";
import { api } from "@/lib/client/api";
import type { StatsResponse } from "@/lib/client/types";
import { PHASES } from "@/lib/constants";
import { formatMoney, fromPaise, toPaise } from "@/lib/money";

const rupeeStr = (paise: number) => (paise ? String(fromPaise(paise)) : "");

export default function BudgetPage({ params }: { params: Promise<{ projectId: string }> }) {
  const { projectId } = use(params);
  const qc = useQueryClient();
  const { data: bundle, can } = useProject(projectId);
  const stats = useQuery({ queryKey: ["stats", projectId], queryFn: () => api<StatsResponse>(`/api/projects/${projectId}/stats`) });
  const editable = can("manageProject");

  const [total, setTotal] = useState("");
  const [cats, setCats] = useState<Record<string, string>>({});
  const [phases, setPhases] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!bundle) return;
    const p = bundle.project;
    setTotal(rupeeStr(p.totalBudget));
    setCats(Object.fromEntries(p.categoryBudgets.map((b) => [b.categoryId, rupeeStr(b.amount)])));
    setPhases(Object.fromEntries(p.phaseBudgets.map((b) => [b.phase, rupeeStr(b.amount)])));
  }, [bundle]);

  const save = useMutation({
    mutationFn: () => {
      const parse = (s: string) => {
        const v = toPaise(s || "0");
        if (Number.isNaN(v) || v < 0) throw new Error(`"${s}" is not a valid amount`);
        return v;
      };
      return api(`/api/projects/${projectId}`, {
        method: "PATCH",
        json: {
          totalBudget: parse(total),
          categoryBudgets: Object.entries(cats).map(([categoryId, a]) => ({ categoryId, amount: parse(a) })),
          phaseBudgets: Object.entries(phases).map(([phase, a]) => ({ phase, amount: parse(a) })),
        },
      });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["project", projectId] });
      qc.invalidateQueries({ queryKey: ["stats", projectId] });
      qc.invalidateQueries({ queryKey: ["projects"] });
      toast.success("Budget saved");
    },
    onError: (e) => toast.error(e.message),
  });

  if (!bundle || stats.isLoading) return <Skeleton className="h-96" />;
  const s = stats.data;
  const spentByCat = new Map(s?.byCategory.map((c) => [c.categoryId, c.amount]));
  const spentByPhase = new Map(s?.byPhase.map((p) => [p.phase, p.amount]));
  const allocated = Object.values(cats).reduce((a, v) => a + (toPaise(v || "0") || 0), 0);
  const totalPaise = toPaise(total || "0") || 0;

  // Categories with a budget or spending first, then the rest.
  const categories = [...bundle.categories].sort(
    (a, b) => Number(Boolean(cats[b._id] || spentByCat.get(b._id))) - Number(Boolean(cats[a._id] || spentByCat.get(a._id))),
  );

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Budget</h1>
        {editable && (
          <Button onClick={() => save.mutate()} loading={save.isPending}>
            Save budget
          </Button>
        )}
      </div>
      {!editable && <p className="text-sm text-muted-foreground">Only the project owner can change the budget.</p>}

      <Card>
        <CardTitle>Total project budget</CardTitle>
        <div className="mb-4 flex items-center gap-2">
          <span className="text-xl text-muted-foreground">₹</span>
          <Input inputMode="decimal" value={total} onChange={(e) => setTotal(e.target.value)} disabled={!editable} className="tabular text-lg" placeholder="25,00,000" />
        </div>
        {totalPaise > 0 && <BudgetBar spent={s?.totals.amount ?? 0} budget={totalPaise} label="Spent" />}
        {allocated > 0 && (
          <p className="mt-3 text-sm text-muted-foreground">
            Allocated to categories: <span className="tabular font-medium text-foreground">{formatMoney(allocated)}</span>
            {totalPaise > 0 && allocated > totalPaise && <span className="text-destructive"> (more than the total budget)</span>}
          </p>
        )}
      </Card>

      <Card>
        <CardTitle>By category</CardTitle>
        <ul className="divide-y">
          {categories.map((c) => {
            const budget = toPaise(cats[c._id] || "0") || 0;
            const spent = spentByCat.get(c._id) ?? 0;
            return (
              <li key={c._id} className="py-3">
                <div className="flex items-center gap-3">
                  <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: c.color }} aria-hidden />
                  <span className="min-w-0 flex-1 truncate text-sm font-medium">{c.name}</span>
                  <span className="tabular hidden text-sm text-muted-foreground sm:inline">{formatMoney(spent)} spent</span>
                  <Input
                    inputMode="decimal"
                    aria-label={`${c.name} budget`}
                    value={cats[c._id] ?? ""}
                    onChange={(e) => setCats((x) => ({ ...x, [c._id]: e.target.value }))}
                    disabled={!editable}
                    placeholder="Budget ₹"
                    className="tabular h-9 w-32 text-sm"
                  />
                </div>
                {budget > 0 && (
                  <div className="mt-2 pl-5">
                    <BudgetBar spent={spent} budget={budget} compact />
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </Card>

      <Card>
        <CardTitle>By construction phase</CardTitle>
        <ul className="divide-y">
          {PHASES.map((p) => {
            const budget = toPaise(phases[p] || "0") || 0;
            const spent = spentByPhase.get(p) ?? 0;
            return (
              <li key={p} className="py-3">
                <div className="flex items-center gap-3">
                  <span className="min-w-0 flex-1 text-sm font-medium">{p}</span>
                  <span className="tabular hidden text-sm text-muted-foreground sm:inline">{formatMoney(spent)} spent</span>
                  <Input
                    inputMode="decimal"
                    aria-label={`${p} budget`}
                    value={phases[p] ?? ""}
                    onChange={(e) => setPhases((x) => ({ ...x, [p]: e.target.value }))}
                    disabled={!editable}
                    placeholder="Budget ₹"
                    className="tabular h-9 w-32 text-sm"
                  />
                </div>
                {budget > 0 && (
                  <div className="mt-2">
                    <BudgetBar spent={spent} budget={budget} compact />
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </Card>
    </div>
  );
}
