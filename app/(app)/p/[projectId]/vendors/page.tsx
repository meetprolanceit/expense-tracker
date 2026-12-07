"use client";

import Link from "next/link";
import { use, useMemo, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Phone, Plus, Search, Store } from "lucide-react";
import { toast } from "sonner";
import { Badge, Button, Card, Dialog, EmptyState, Input, Skeleton } from "@/components/ui";
import { VendorForm } from "@/components/vendor-form";
import { useProject, useVendors } from "@/lib/client/hooks";
import { api } from "@/lib/client/api";
import { formatMoney } from "@/lib/money";
import { VENDOR_TYPE_LABELS } from "@/lib/constants";

export default function VendorsPage({ params }: { params: Promise<{ projectId: string }> }) {
  const { projectId } = use(params);
  const qc = useQueryClient();
  const { can } = useProject(projectId);
  const { data, isLoading } = useVendors(projectId);
  const [q, setQ] = useState("");
  const [adding, setAdding] = useState(false);

  const list = useMemo(() => {
    const t = q.trim().toLowerCase();
    return (data ?? []).filter((v) => !t || v.name.toLowerCase().includes(t) || v.phone?.includes(t));
  }, [data, q]);
  const totals = useMemo(
    () => (data ?? []).reduce((a, v) => ({ paid: a.paid + v.paid, pending: a.pending + v.pending }), { paid: 0, pending: 0 }),
    [data],
  );

  const create = useMutation({
    mutationFn: (body: unknown) => api(`/api/projects/${projectId}/vendors`, { method: "POST", json: body }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["vendors", projectId] });
      setAdding(false);
      toast.success("Vendor added");
    },
    onError: (e) => toast.error(e.message),
  });

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Vendors</h1>
        {can("manageVendors") && (
          <Button size="sm" onClick={() => setAdding(true)}>
            <Plus className="h-4 w-4" /> Add vendor
          </Button>
        )}
      </div>

      <div className="grid grid-cols-2 gap-3">
        <Card>
          <p className="text-sm text-muted-foreground">Paid to vendors</p>
          <p className="tabular text-xl font-semibold">{formatMoney(totals.paid)}</p>
        </Card>
        <Card>
          <p className="text-sm text-muted-foreground">Pending</p>
          <p className="tabular text-xl font-semibold">{formatMoney(totals.pending)}</p>
        </Card>
      </div>

      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search vendors" className="pl-9" />
      </div>

      {isLoading && <Skeleton className="h-40" />}
      {data && list.length === 0 && (
        <EmptyState icon={<Store className="h-10 w-10" />} title={q ? "No vendor matches" : "No vendors yet"}>
          Add suppliers, contractors and labour heads to see what you paid and what is pending.
        </EmptyState>
      )}

      <div className="grid gap-3 sm:grid-cols-2">
        {list.map((v) => (
          <Link key={v._id} href={`/p/${projectId}/vendors/${v._id}`}>
            <Card className="h-full hover:shadow-md">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate font-semibold">{v.name}</p>
                  <p className="text-sm text-muted-foreground">{VENDOR_TYPE_LABELS[v.type]}</p>
                </div>
                {v.pending > 0 && <Badge tone="warning">{formatMoney(v.pending)} due</Badge>}
              </div>
              <div className="mt-3 flex items-end justify-between text-sm">
                <div>
                  <p className="tabular text-lg font-semibold">{formatMoney(v.total)}</p>
                  <p className="text-muted-foreground">{v.count} expenses</p>
                </div>
                {v.phone && (
                  <span className="inline-flex items-center gap-1 text-muted-foreground">
                    <Phone className="h-3.5 w-3.5" /> {v.phone}
                  </span>
                )}
              </div>
            </Card>
          </Link>
        ))}
      </div>

      <Dialog open={adding} onClose={() => setAdding(false)} title="Add vendor">
        <VendorForm onSubmit={(v) => create.mutate(v)} saving={create.isPending} />
      </Dialog>
    </div>
  );
}
