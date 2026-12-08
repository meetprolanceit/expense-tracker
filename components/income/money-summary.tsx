"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { ArrowDownLeft, ArrowUpRight, Scale } from "lucide-react";
import { Card, CardTitle, cn } from "@/components/ui";
import { LoanBar } from "./loan-bar";
import { api } from "@/lib/client/api";
import type { IncomeStatsResponse } from "@/lib/client/types";
import { formatMoney } from "@/lib/money";

/** Dashboard card: money received, paid out, balance in hand, and loan disbursement progress. */
export function MoneySummary({ projectId }: { projectId: string }) {
  const { data: s } = useQuery({
    queryKey: ["income-stats", projectId],
    queryFn: () => api<IncomeStatsResponse>(`/api/projects/${projectId}/income/stats`),
  });
  if (!s) return null;
  if (s.totals.count === 0 && s.loans.length === 0) {
    return (
      <Card className="flex items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">Record loan disbursements and money from family to see your balance in hand.</p>
        <Link href={`/p/${projectId}/income`} className="shrink-0 text-sm font-medium text-primary">
          Money received →
        </Link>
      </Card>
    );
  }
  return (
    <Card>
      <CardTitle action={<Link href={`/p/${projectId}/income`} className="text-sm text-primary">Details</Link>}>Money in vs out</CardTitle>
      <div className="grid grid-cols-3 gap-2">
        <div className="min-w-0 rounded-xl bg-muted p-2 sm:p-3">
          <p className="flex items-center gap-1 text-xs text-muted-foreground">
            <ArrowDownLeft className="h-3.5 w-3.5" /> Received
          </p>
          <p className="tabular break-words text-sm font-semibold sm:text-base">{formatMoney(s.totals.received)}</p>
        </div>
        <div className="min-w-0 rounded-xl bg-muted p-2 sm:p-3">
          <p className="flex items-center gap-1 text-xs text-muted-foreground">
            <ArrowUpRight className="h-3.5 w-3.5" /> Paid out
          </p>
          <p className="tabular break-words text-sm font-semibold sm:text-base">{formatMoney(s.paidOut)}</p>
        </div>
        <div className="min-w-0 rounded-xl bg-muted p-2 sm:p-3">
          <p className="flex items-center gap-1 text-xs text-muted-foreground">
            <Scale className="h-3.5 w-3.5" /> Balance
          </p>
          <p className={cn("tabular break-words text-sm font-semibold sm:text-base", s.balance < 0 && "text-destructive")}>{formatMoney(s.balance)}</p>
        </div>
      </div>
      {s.totals.pending > 0 && <p className="mt-2 text-xs text-muted-foreground">{formatMoney(s.totals.pending)} more is pending (cheques not cleared) and not counted yet.</p>}
      {s.loans.map((l) => (
        <div key={l.sourceId} className="mt-4">
          <p className="mb-1 text-sm font-medium">{l.name}</p>
          <LoanBar disbursed={l.disbursed} sanctioned={l.sanctioned} pending={l.pending} />
        </div>
      ))}
      {s.bySource.filter((b) => b.type !== "loan").length > 0 && (
        <ul className="mt-4 divide-y text-sm">
          {s.bySource
            .filter((b) => b.type !== "loan")
            .slice(0, 5)
            .map((b) => (
              <li key={b.sourceId}>
                <Link href={`/p/${projectId}/income/sources/${b.sourceId}`} className="flex justify-between py-2 hover:text-primary">
                  <span>{b.name}</span>
                  <span className="tabular font-medium">{formatMoney(b.received)}</span>
                </Link>
              </li>
            ))}
        </ul>
      )}
    </Card>
  );
}
