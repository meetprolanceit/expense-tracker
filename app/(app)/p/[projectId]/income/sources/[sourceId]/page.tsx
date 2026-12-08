"use client";

import Link from "next/link";
import { use, useState } from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Pencil, Phone, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button, Card, CardTitle, Dialog, EmptyState, Skeleton } from "@/components/ui";
import { SourceForm } from "@/components/income/source-form";
import { IncomeCard } from "@/components/income/income-card";
import { LoanBar } from "@/components/income/loan-bar";
import { useProject } from "@/lib/client/hooks";
import { api } from "@/lib/client/api";
import type { FundSource, Income } from "@/lib/client/types";
import { formatMoney } from "@/lib/money";
import { SOURCE_TYPE_LABELS } from "@/lib/constants";

type Detail = { source: FundSource; received: number; pending: number; entries: Income[] };

export default function SourceDetailPage({ params }: { params: Promise<{ projectId: string; sourceId: string }> }) {
  const { projectId, sourceId } = use(params);
  const router = useRouter();
  const qc = useQueryClient();
  const { can, memberById } = useProject(projectId);
  const [editing, setEditing] = useState(false);

  const { data, isLoading, error } = useQuery({
    queryKey: ["sources", projectId, sourceId],
    queryFn: () => api<Detail>(`/api/projects/${projectId}/sources/${sourceId}`),
  });
  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["sources", projectId] });
    qc.invalidateQueries({ queryKey: ["income-stats", projectId] });
  };

  const update = useMutation({
    mutationFn: (body: unknown) => api(`/api/projects/${projectId}/sources/${sourceId}`, { method: "PATCH", json: body }),
    onSuccess: () => {
      refresh();
      setEditing(false);
      toast.success("Saved");
    },
    onError: (e) => toast.error(e.message),
  });
  const remove = useMutation({
    mutationFn: () => api(`/api/projects/${projectId}/sources/${sourceId}`, { method: "DELETE" }),
    onSuccess: () => {
      refresh();
      router.replace(`/p/${projectId}/income`);
      toast.success("Removed");
    },
    onError: (e) => toast.error(e.message),
  });

  if (isLoading) return <Skeleton className="h-80" />;
  if (error || !data) return <EmptyState title="Not found">{error?.message}</EmptyState>;
  const s = data.source;

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <div className="flex items-center justify-between">
        <Link href={`/p/${projectId}/income`} className="inline-flex items-center gap-1 text-sm text-muted-foreground">
          <ArrowLeft className="h-4 w-4" /> Money received
        </Link>
        <div className="flex gap-2">
          {can("manageSources") && (
            <Button size="sm" variant="outline" onClick={() => setEditing(true)}>
              <Pencil className="h-4 w-4" /> Edit
            </Button>
          )}
          {can("deleteSource") && (
            <Button size="sm" variant="outline" aria-label="Remove" onClick={() => confirm(`Remove ${s.name}? Past entries stay in the totals.`) && remove.mutate()}>
              <Trash2 className="h-4 w-4 text-destructive" />
            </Button>
          )}
        </div>
      </div>

      <Card>
        <p className="text-sm text-muted-foreground">{SOURCE_TYPE_LABELS[s.type]}</p>
        <h1 className="text-xl font-semibold">{s.name}</h1>
        <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
          {s.relation && <span>{s.relation}</span>}
          {s.phone && (
            <a href={`tel:${s.phone}`} className="inline-flex items-center gap-1 text-primary">
              <Phone className="h-4 w-4" /> {s.phone}
            </a>
          )}
          {s.bankName && <span>{s.bankName}</span>}
          {s.loanAccountNumber && <span>A/c {s.loanAccountNumber}</span>}
          {s.interestRate ? <span>{s.interestRate}% p.a.</span> : null}
        </div>
        {s.notes && <p className="mt-2 text-sm">{s.notes}</p>}
        <div className="mt-4 grid grid-cols-2 gap-2 text-center">
          <div className="rounded-xl bg-muted p-2">
            <p className="text-xs text-muted-foreground">Received</p>
            <p className="tabular font-semibold">{formatMoney(data.received)}</p>
          </div>
          <div className="rounded-xl bg-muted p-2">
            <p className="text-xs text-muted-foreground">Pending / not cleared</p>
            <p className="tabular font-semibold">{formatMoney(data.pending)}</p>
          </div>
        </div>
        {s.type === "loan" && (
          <div className="mt-4">
            <LoanBar disbursed={data.received} sanctioned={s.sanctionedAmount} pending={data.pending} />
          </div>
        )}
      </Card>

      <Card>
        <CardTitle
          action={
            can("createIncome") && (
              <Link href={`/p/${projectId}/income/new`}>
                <Button size="sm" variant="outline">
                  <Plus className="h-4 w-4" /> Add
                </Button>
              </Link>
            )
          }
        >
          {s.type === "loan" ? "Disbursements" : "Payments received"}
        </CardTitle>
        {data.entries.length === 0 ? (
          <p className="py-4 text-center text-sm text-muted-foreground">Nothing received yet.</p>
        ) : (
          <div className="space-y-2">
            {data.entries.map((e) => (
              <IncomeCard key={e._id} income={e} href={`/p/${projectId}/income/${e._id}`} source={s} receivedBy={memberById.get(e.receivedBy)} />
            ))}
          </div>
        )}
      </Card>

      <Dialog open={editing} onClose={() => setEditing(false)} title="Edit">
        <SourceForm source={s} onSubmit={(b) => update.mutate(b)} saving={update.isPending} />
      </Dialog>
    </div>
  );
}
