import { formatMoney, percentUsed } from "@/lib/money";

/** Loan disbursed vs sanctioned. Neutral colour: this is progress, not a warning. */
export function LoanBar({ disbursed, sanctioned, pending = 0 }: { disbursed: number; sanctioned: number; pending?: number }) {
  if (!sanctioned) {
    return <p className="text-sm text-muted-foreground">Disbursed so far: <span className="tabular font-medium text-foreground">{formatMoney(disbursed)}</span> (no sanctioned amount set)</p>;
  }
  const pct = percentUsed(disbursed, sanctioned);
  return (
    <div>
      <div className="h-2.5 w-full overflow-hidden rounded-full bg-muted" role="progressbar" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100} aria-label={`${pct}% disbursed`}>
        <div className="h-full rounded-full" style={{ width: `${Math.min(pct, 100)}%`, background: "var(--series-1)" }} />
      </div>
      <div className="mt-1 flex flex-wrap justify-between gap-x-3 text-xs text-muted-foreground">
        <span>
          <span className="tabular font-medium text-foreground">{formatMoney(disbursed)}</span> of {formatMoney(sanctioned)} disbursed ({pct}%)
        </span>
        <span>
          Remaining <span className="tabular font-medium text-foreground">{formatMoney(Math.max(sanctioned - disbursed, 0))}</span>
          {pending > 0 && ` · ${formatMoney(pending)} pending`}
        </span>
      </div>
    </div>
  );
}
