import { AlertTriangle, CheckCircle2, XCircle } from "lucide-react";
import { budgetLevel, formatMoney, percentUsed } from "@/lib/money";
import { cn } from "@/components/ui";

const LEVEL = {
  ok: { color: "var(--status-good)", Icon: CheckCircle2, label: "On track" },
  warning: { color: "var(--status-warning)", Icon: AlertTriangle, label: "Over 80% used" },
  over: { color: "var(--status-critical)", Icon: XCircle, label: "Over budget" },
} as const;

/** Budget vs actual. The status colour always comes with an icon and a text label. */
export function BudgetBar({
  spent,
  budget,
  label,
  compact,
  currency = "INR",
}: {
  spent: number;
  budget: number;
  label?: string;
  compact?: boolean;
  currency?: string;
}) {
  const pct = percentUsed(spent, budget);
  const level = budgetLevel(spent, budget);
  const { color, Icon, label: levelLabel } = LEVEL[level];
  return (
    <div>
      {label && (
        <div className="mb-1 flex items-baseline justify-between gap-2 text-sm">
          <span className="truncate font-medium">{label}</span>
          <span className="tabular shrink-0 text-muted-foreground">
            {formatMoney(spent, currency)} / {formatMoney(budget, currency)}
          </span>
        </div>
      )}
      <div
        className="h-2.5 w-full overflow-hidden rounded-full bg-muted"
        role="progressbar"
        aria-valuenow={Math.round(pct)}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={`${label ?? "Budget"}: ${pct}% used`}
      >
        <div className="h-full rounded-full transition-all" style={{ width: `${Math.min(pct, 100)}%`, background: color }} />
      </div>
      <div className={cn("mt-1 flex items-center justify-between text-xs", compact && "mt-0.5")}>
        <span className="inline-flex items-center gap-1 text-muted-foreground">
          <Icon className="h-3.5 w-3.5" style={{ color }} aria-hidden />
          {levelLabel}
        </span>
        <span className="tabular font-medium">{pct}% used</span>
      </div>
    </div>
  );
}
