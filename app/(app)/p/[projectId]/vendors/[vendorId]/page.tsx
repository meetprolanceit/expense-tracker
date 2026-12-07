"use client";

import Link from "next/link";
import { use, useState } from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Pencil, Phone, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button, Card, CardTitle, Dialog, EmptyState, Skeleton } from "@/components/ui";
import { VendorForm } from "@/components/vendor-form";
import { ExpenseCard } from "@/components/expense/expense-card";
import { useProject } from "@/lib/client/hooks";
import { api } from "@/lib/client/api";
import type { Expense, Vendor } from "@/lib/client/types";
import { formatMoney } from "@/lib/money";
import { VENDOR_TYPE_LABELS } from "@/lib/constants";

type Detail = { vendor: Vendor; total: number; paid: number; pending: number; expenses: Expense[] };

export default function VendorDetailPage({ params }: { params: Promise<{ projectId: string; vendorId: string }> }) {
  const { projectId, vendorId } = use(params);
  const router = useRouter();
  const qc = useQueryClient();
  const { can, categoryById, memberById } = useProject(projectId);
  const [editing, setEditing] = useState(false);

  const { data, isLoading, error } = useQuery({
    queryKey: ["vendors", projectId, vendorId],
    queryFn: () => api<Detail>(`/api/projects/${projectId}/vendors/${vendorId}`),
  });

  const update = useMutation({
    mutationFn: (body: unknown) => api(`/api/projects/${projectId}/vendors/${vendorId}`, { method: "PATCH", json: body }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["vendors", projectId] });
      setEditing(false);
      toast.success("Vendor updated");
    },
    onError: (e) => toast.error(e.message),
  });

  const remove = useMutation({
    mutationFn: () => api(`/api/projects/${projectId}/vendors/${vendorId}`, { method: "DELETE" }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["vendors", projectId] });
      toast.success("Vendor removed");
      router.replace(`/p/${projectId}/vendors`);
    },
    onError: (e) => toast.error(e.message),
  });

  if (isLoading) return <Skeleton className="h-80" />;
  if (error || !data) return <EmptyState title="Vendor not found">{error?.message}</EmptyState>;
  const v = data.vendor;

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <div className="flex items-center justify-between">
        <Link href={`/p/${projectId}/vendors`} className="inline-flex items-center gap-1 text-sm text-muted-foreground">
          <ArrowLeft className="h-4 w-4" /> Vendors
        </Link>
        <div className="flex gap-2">
          {can("manageVendors") && (
            <Button size="sm" variant="outline" onClick={() => setEditing(true)}>
              <Pencil className="h-4 w-4" /> Edit
            </Button>
          )}
          {can("deleteVendor") && (
            <Button
              size="sm"
              variant="outline"
              onClick={() => confirm(`Remove ${v.name}? Past expenses keep their history.`) && remove.mutate()}
            >
              <Trash2 className="h-4 w-4 text-destructive" />
            </Button>
          )}
        </div>
      </div>

      <Card>
        <h1 className="text-xl font-semibold">{v.name}</h1>
        <p className="text-sm text-muted-foreground">{VENDOR_TYPE_LABELS[v.type]}</p>
        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm">
          {v.phone && (
            <a href={`tel:${v.phone}`} className="inline-flex items-center gap-1 text-primary">
              <Phone className="h-4 w-4" /> {v.phone}
            </a>
          )}
          {v.gstNumber && <span>GST: {v.gstNumber}</span>}
          {v.address && <span className="text-muted-foreground">{v.address}</span>}
        </div>
        {v.notes && <p className="mt-2 text-sm text-muted-foreground">{v.notes}</p>}
        <div className="mt-4 grid grid-cols-3 gap-2 text-center">
          <div className="rounded-xl bg-muted p-2">
            <p className="text-xs text-muted-foreground">Total</p>
            <p className="tabular font-semibold">{formatMoney(data.total)}</p>
          </div>
          <div className="rounded-xl bg-muted p-2">
            <p className="text-xs text-muted-foreground">Paid</p>
            <p className="tabular font-semibold">{formatMoney(data.paid)}</p>
          </div>
          <div className="rounded-xl bg-muted p-2">
            <p className="text-xs text-muted-foreground">Pending</p>
            <p className="tabular font-semibold">{formatMoney(data.pending)}</p>
          </div>
        </div>
      </Card>

      <Card>
        <CardTitle>Payment history</CardTitle>
        {data.expenses.length === 0 ? (
          <p className="py-4 text-center text-sm text-muted-foreground">No expenses with this vendor yet.</p>
        ) : (
          <div className="space-y-2">
            {data.expenses.map((e) => (
              <ExpenseCard key={e._id} expense={e} href={`/p/${projectId}/expenses/${e._id}`} category={categoryById.get(e.categoryId)} paidBy={memberById.get(e.paidBy)} />
            ))}
          </div>
        )}
      </Card>

      <Dialog open={editing} onClose={() => setEditing(false)} title="Edit vendor">
        <VendorForm vendor={v} onSubmit={(body) => update.mutate(body)} saving={update.isPending} />
      </Dialog>
    </div>
  );
}
