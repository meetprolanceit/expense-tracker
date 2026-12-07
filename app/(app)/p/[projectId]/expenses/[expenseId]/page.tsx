"use client";

import { Suspense, use } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { format, formatDistanceToNow } from "date-fns";
import { ArrowLeft, History, Pencil, Trash2 } from "lucide-react";
import { Badge, Button, Card, CardTitle, EmptyState, Skeleton } from "@/components/ui";
import { ExpenseForm } from "@/components/expense/expense-form";
import { ReceiptThumb } from "@/components/expense/receipts";
import { useProject, useVendors } from "@/lib/client/hooks";
import { api } from "@/lib/client/api";
import type { Expense } from "@/lib/client/types";
import { formatMoney } from "@/lib/money";
import { PAYMENT_MODE_LABELS, STATUS_LABELS } from "@/lib/constants";
import { useDeleteExpense } from "@/lib/client/use-delete-expense";

type Detail = {
  expense: Expense;
  canModify: boolean;
  history: { _id: string; action: string; userName: string; meta: { changes?: Record<string, { from: unknown; to: unknown }> }; createdAt: string }[];
};

const FIELD_LABELS: Record<string, string> = {
  title: "Title", amount: "Amount", paidAmount: "Paid amount", status: "Status", date: "Date", categoryId: "Category",
  phase: "Phase", vendorId: "Vendor", paidBy: "Paid by", paymentMode: "Payment mode", quantity: "Quantity", unit: "Unit",
  rate: "Rate", notes: "Notes", description: "Description", subCategory: "Sub-category", tags: "Tags",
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

function Detail({ projectId, expenseId }: { projectId: string; expenseId: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const editing = useSearchParams().get("edit") === "1";
  const { categoryById, memberById } = useProject(projectId);
  const { data: vendors = [] } = useVendors(projectId);
  const deleteExpense = useDeleteExpense(projectId);

  const { data, isLoading, error } = useQuery({
    queryKey: ["expense", projectId, expenseId],
    queryFn: () => api<Detail>(`/api/projects/${projectId}/expenses/${expenseId}`),
  });

  if (isLoading) return <Skeleton className="h-96" />;
  if (error || !data) return <EmptyState title="Expense not found">{error?.message}</EmptyState>;
  const e = data.expense;
  const cat = categoryById.get(e.categoryId);
  const vendor = vendors.find((v) => v._id === e.vendorId);

  const show = (field: string, v: unknown): string => {
    if (v === null || v === undefined || v === "") return "—";
    if (["amount", "paidAmount", "rate"].includes(field)) return formatMoney(Number(v));
    if (field === "date") return format(new Date(String(v)), "d MMM yyyy");
    if (field === "categoryId") return categoryById.get(String(v))?.name ?? "?";
    if (field === "paidBy") return memberById.get(String(v))?.name ?? "?";
    if (field === "vendorId") return vendors.find((x) => x._id === String(v))?.name ?? "?";
    if (field === "status") return STATUS_LABELS[v as keyof typeof STATUS_LABELS] ?? String(v);
    if (field === "paymentMode") return PAYMENT_MODE_LABELS[v as keyof typeof PAYMENT_MODE_LABELS] ?? String(v);
    if (Array.isArray(v)) return v.join(", ") || "—";
    return String(v);
  };

  if (editing && data.canModify) {
    return (
      <div className="mx-auto max-w-xl">
        <h1 className="mb-4 text-2xl font-semibold">Edit expense</h1>
        <ExpenseForm projectId={projectId} expense={e} onDone={() => router.replace(pathname)} />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <div className="flex items-center justify-between">
        <Link href={`/p/${projectId}/expenses`} className="inline-flex items-center gap-1 text-sm text-muted-foreground">
          <ArrowLeft className="h-4 w-4" /> Expenses
        </Link>
        {data.canModify && (
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={() => router.replace(`${pathname}?edit=1`)}>
              <Pencil className="h-4 w-4" /> Edit
            </Button>
            <Button variant="outline" size="sm" onClick={() => deleteExpense(e._id, e.title, () => router.replace(`/p/${projectId}/expenses`))}>
              <Trash2 className="h-4 w-4 text-destructive" /> Delete
            </Button>
          </div>
        )}
      </div>

      <Card>
        <div className="mb-1 flex items-center gap-2 text-sm text-muted-foreground">
          <span className="h-2.5 w-2.5 rounded-full" style={{ background: cat?.color }} />
          {cat?.name}
        </div>
        <h1 className="text-xl font-semibold">{e.title}</h1>
        <p className="tabular mt-2 text-3xl font-semibold">{formatMoney(e.amount)}</p>
        {e.status !== "paid" && (
          <Badge tone={e.status === "pending" ? "critical" : "warning"} className="mt-2">
            {STATUS_LABELS[e.status]} · {formatMoney(e.amount - e.paidAmount)} due
          </Badge>
        )}
        <dl className="mt-4 text-sm">
          <Row label="Date">{format(new Date(e.date), "EEEE, d MMM yyyy")}</Row>
          <Row label="Paid by">{memberById.get(e.paidBy)?.name}</Row>
          <Row label="Payment mode">{PAYMENT_MODE_LABELS[e.paymentMode]}</Row>
          <Row label="Vendor">{vendor ? <Link className="text-primary" href={`/p/${projectId}/vendors/${vendor._id}`}>{vendor.name}</Link> : null}</Row>
          {e.status === "partial" && <Row label="Paid so far">{formatMoney(e.paidAmount)}</Row>}
          <Row label="Phase">{e.phase}</Row>
          <Row label="Quantity">{e.quantity ? `${e.quantity} ${e.unit ?? ""}${e.rate ? ` × ${formatMoney(e.rate)}` : ""}` : null}</Row>
          <Row label="Tags">{e.tags?.length ? e.tags.join(", ") : null}</Row>
          <Row label="Added">{format(new Date(e.createdAt), "d MMM yyyy, h:mm a")} by {memberById.get(e.createdBy)?.name ?? "a former member"}</Row>
        </dl>
        {e.notes && <p className="mt-3 whitespace-pre-wrap rounded-xl bg-muted p-3 text-sm">{e.notes}</p>}
      </Card>

      {e.attachments.length > 0 && (
        <Card>
          <CardTitle>Receipts</CardTitle>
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
        <ol className="space-y-3 text-sm">
          {data.history.map((h) => (
            <li key={h._id}>
              <p>
                <span className="font-medium">{h.userName}</span> {h.action} this expense{" "}
                <span className="text-muted-foreground">· {formatDistanceToNow(new Date(h.createdAt), { addSuffix: true })}</span>
              </p>
              {h.meta?.changes && (
                <ul className="mt-1 space-y-0.5 text-muted-foreground">
                  {Object.entries(h.meta.changes).map(([k, c]) => (
                    <li key={k}>
                      {FIELD_LABELS[k] ?? k}: {show(k, c.from)} → <span className="text-foreground">{show(k, c.to)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ol>
      </Card>
    </div>
  );
}

export default function ExpenseDetailPage({ params }: { params: Promise<{ projectId: string; expenseId: string }> }) {
  const { projectId, expenseId } = use(params);
  return (
    <Suspense>
      <Detail projectId={projectId} expenseId={expenseId} />
    </Suspense>
  );
}
