"use client";

import Link from "next/link";
import { use, useState } from "react";
import { useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { format, formatDistanceToNow } from "date-fns";
import { ArrowLeft, History, Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Badge, Button, Card, CardTitle, EmptyState, Skeleton } from "@/components/ui";
import { IncomeForm } from "@/components/income/income-form";
import { ReceiptThumb } from "@/components/expense/receipts";
import { useProject, useSources } from "@/lib/client/hooks";
import { api } from "@/lib/client/api";
import type { Income } from "@/lib/client/types";
import { formatMoney } from "@/lib/money";
import { INCOME_STATUS_LABELS, PAYMENT_MODE_LABELS, SOURCE_TYPE_LABELS } from "@/lib/constants";

type Detail = {
  income: Income;
  canModify: boolean;
  history: { _id: string; action: string; userName: string; meta: { changes?: Record<string, unknown> }; createdAt: string }[];
};

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  if (children === null || children === undefined || children === "") return null;
  return (
    <div className="flex justify-between gap-4 border-b py-2.5 last:border-0">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="text-right font-medium">{children}</dd>
    </div>
  );
}

export default function IncomeDetailPage({ params }: { params: Promise<{ projectId: string; incomeId: string }> }) {
  const { projectId, incomeId } = use(params);
  const router = useRouter();
  const qc = useQueryClient();
  const { memberById } = useProject(projectId);
  const { data: sources = [] } = useSources(projectId);
  const [editing, setEditing] = useState(false);

  const { data, isLoading, error } = useQuery({
    queryKey: ["income-entry", projectId, incomeId],
    queryFn: () => api<Detail>(`/api/projects/${projectId}/income/${incomeId}`),
  });

  const refresh = () => {
    for (const k of ["income", "sources", "income-stats", "income-entry"]) qc.invalidateQueries({ queryKey: [k, projectId] });
  };

  async function remove() {
    if (!data || !confirm(`Delete "${data.income.title}"?`)) return;
    try {
      await api(`/api/projects/${projectId}/income/${incomeId}`, { method: "DELETE" });
      refresh();
      router.replace(`/p/${projectId}/income`);
      toast.success("Entry deleted", {
        action: {
          label: "Undo",
          onClick: async () => {
            await api(`/api/projects/${projectId}/income/${incomeId}`, { method: "PUT" }).catch((e) => toast.error(e.message));
            refresh();
          },
        },
      });
    } catch (e) {
      toast.error((e as Error).message);
    }
  }

  if (isLoading) return <Skeleton className="h-96" />;
  if (error || !data) return <EmptyState title="Entry not found">{error?.message}</EmptyState>;
  const e = data.income;
  const src = sources.find((x) => x._id === e.sourceId);

  if (editing) {
    return (
      <div className="mx-auto max-w-xl">
        <h1 className="mb-4 text-2xl font-semibold">Edit money received</h1>
        <IncomeForm projectId={projectId} income={e} onDone={() => setEditing(false)} />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <div className="flex items-center justify-between">
        <Link href={`/p/${projectId}/income`} className="inline-flex items-center gap-1 text-sm text-muted-foreground">
          <ArrowLeft className="h-4 w-4" /> Money received
        </Link>
        {data.canModify && (
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={() => setEditing(true)}>
              <Pencil className="h-4 w-4" /> Edit
            </Button>
            <Button variant="outline" size="sm" onClick={remove}>
              <Trash2 className="h-4 w-4 text-destructive" /> Delete
            </Button>
          </div>
        )}
      </div>

      <Card>
        <p className="text-sm text-muted-foreground">{src ? SOURCE_TYPE_LABELS[src.type] : ""}</p>
        <h1 className="text-xl font-semibold">{e.title}</h1>
        <p className="tabular mt-2 text-3xl font-semibold text-green-700 dark:text-green-400">+{formatMoney(e.amount)}</p>
        {e.status === "pending" && (
          <Badge tone="warning" className="mt-2">
            {INCOME_STATUS_LABELS.pending}
          </Badge>
        )}
        <dl className="mt-4 text-sm">
          <Row label="From">{src ? <Link className="text-primary" href={`/p/${projectId}/income/sources/${src._id}`}>{src.name}</Link> : null}</Row>
          <Row label="Date">{format(new Date(e.date), "EEEE, d MMM yyyy")}</Row>
          <Row label="Mode">{PAYMENT_MODE_LABELS[e.mode]}</Row>
          <Row label="Cheque no.">{e.chequeNumber}</Row>
          <Row label="Bank">{e.bankName}</Row>
          <Row label="Reference">{e.reference}</Row>
          <Row label="Received by">{memberById.get(e.receivedBy)?.name}</Row>
          <Row label="Added">{format(new Date(e.createdAt), "d MMM yyyy, h:mm a")} by {memberById.get(e.createdBy)?.name ?? "a former member"}</Row>
        </dl>
        {e.notes && <p className="mt-3 whitespace-pre-wrap rounded-xl bg-muted p-3 text-sm">{e.notes}</p>}
      </Card>

      {e.attachments.length > 0 && (
        <Card>
          <CardTitle>Proof</CardTitle>
          <div className="flex flex-wrap gap-2">
            {e.attachments.map((a) => (
              <ReceiptThumb key={a.url} a={a} />
            ))}
          </div>
        </Card>
      )}

      <Card>
        <CardTitle>
          <span className="inline-flex items-center gap-2">
            <History className="h-4 w-4" /> History
          </span>
        </CardTitle>
        <ol className="space-y-2 text-sm">
          {data.history.map((h) => (
            <li key={h._id}>
              <span className="font-medium">{h.userName}</span> {h.action} this entry
              {h.meta?.changes && <span className="text-muted-foreground"> ({Object.keys(h.meta.changes).join(", ")})</span>}
              <span className="text-muted-foreground"> · {formatDistanceToNow(new Date(h.createdAt), { addSuffix: true })}</span>
            </li>
          ))}
        </ol>
      </Card>
    </div>
  );
}
