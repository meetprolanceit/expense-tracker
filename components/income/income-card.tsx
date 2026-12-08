import Link from "next/link";
import { CloudOff, Landmark, Paperclip, PiggyBank, User, Wallet } from "lucide-react";
import { Badge } from "@/components/ui";
import type { FundSource, Income, Member } from "@/lib/client/types";
import { formatMoney } from "@/lib/money";
import { PAYMENT_MODE_LABELS, type SourceType } from "@/lib/constants";

export const SOURCE_ICON: Record<SourceType, typeof User> = { loan: Landmark, person: User, own: PiggyBank, other: Wallet };

/** One money-received row. Amounts read as incoming (green "+"), with the status as text, not colour alone. */
export function IncomeCard({ income, href, source, receivedBy }: { income: Income; href?: string; source?: FundSource; receivedBy?: Member }) {
  const Icon = SOURCE_ICON[source?.type ?? "other"];
  const body = (
    <div className="flex items-center gap-3 p-3">
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-green-100 text-green-800 dark:bg-green-950 dark:text-green-300" aria-hidden>
        <Icon className="h-5 w-5" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate font-medium">{income.title}</p>
        <p className="truncate text-sm text-muted-foreground">
          {[source?.name, PAYMENT_MODE_LABELS[income.mode] + (income.chequeNumber ? ` #${income.chequeNumber}` : ""), receivedBy?.name].filter(Boolean).join(" · ")}
        </p>
        <div className="mt-1 flex flex-wrap gap-1">
          {income._pending && (
            <Badge tone="warning">
              <CloudOff className="h-3 w-3" /> Pending sync
            </Badge>
          )}
          {income.status === "pending" && <Badge tone="warning">Not cleared yet</Badge>}
          {income.attachments?.length > 0 && (
            <Badge>
              <Paperclip className="h-3 w-3" /> {income.attachments.length}
            </Badge>
          )}
        </div>
      </div>
      <p className={`tabular shrink-0 text-right font-semibold ${income.status === "received" ? "text-green-700 dark:text-green-400" : "text-muted-foreground"}`}>
        +{formatMoney(income.amount)}
      </p>
    </div>
  );
  return (
    <div className="overflow-hidden rounded-2xl border bg-card">
      {href && !income._pending ? (
        <Link href={href} className="block hover:bg-muted/50">
          {body}
        </Link>
      ) : (
        body
      )}
    </div>
  );
}
