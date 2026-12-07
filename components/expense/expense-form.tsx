"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useQueryClient } from "@tanstack/react-query";
import { ChevronDown } from "lucide-react";
import { toast } from "sonner";
import { Button, Chips, FieldError, Input, Label, Select, Textarea, cn } from "@/components/ui";
import { VendorPicker } from "./vendor-picker";
import { ReceiptUploader } from "./receipts";
import { useCurrentUser } from "@/components/current-user";
import { useProject } from "@/lib/client/hooks";
import { api, ApiClientError } from "@/lib/client/api";
import type { Attachment, Expense } from "@/lib/client/types";
import { enqueueExpense } from "@/lib/offline/syncQueue";
import { expenseCreateSchema } from "@/lib/validations/expense";
import { EXPENSE_STATUSES, PAYMENT_MODES, PAYMENT_MODE_LABELS, PHASES, STATUS_LABELS, UNITS } from "@/lib/constants";
import { formatMoney, fromPaise, toPaise } from "@/lib/money";

const money = (required: boolean) =>
  z.string().refine((v) => (!v && !required) || (!Number.isNaN(toPaise(v)) && toPaise(v) >= 0), "Enter a valid amount");

const formSchema = z
  .object({
    amount: money(true).refine((v) => toPaise(v) > 0, "Enter the amount"),
    title: z.string().max(200),
    categoryId: z.string().min(1, "Pick a category"),
    date: z.string().min(1, "Pick a date"),
    paidBy: z.string().min(1),
    status: z.enum(EXPENSE_STATUSES),
    paidAmount: money(false),
    paymentMode: z.enum(PAYMENT_MODES),
    vendorId: z.string().nullable(),
    quantity: z.string(),
    unit: z.string(),
    rate: money(false),
    phase: z.string(),
    notes: z.string().max(2000),
    tags: z.string(),
    attachments: z.array(z.custom<Attachment>()),
  })
  .superRefine((v, ctx) => {
    if (v.status === "partial") {
      const paid = toPaise(v.paidAmount || "0");
      if (!(paid > 0 && paid < toPaise(v.amount))) {
        ctx.addIssue({ code: "custom", path: ["paidAmount"], message: "Paid amount must be more than 0 and less than the total" });
      }
    }
  });

type FormValues = z.infer<typeof formSchema>;

const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

/** Dates are stored at 12:00 UTC so the calendar day is the same in every Indian (and most other) timezones. */
const toApiDate = (d: string) => `${d}T12:00:00.000Z`;

function toPayload(v: FormValues, categoryName: string) {
  const qty = v.quantity ? Number(v.quantity) : null;
  return {
    title: v.title.trim() || categoryName,
    amount: toPaise(v.amount),
    status: v.status,
    paidAmount: v.status === "partial" ? toPaise(v.paidAmount) : undefined,
    date: toApiDate(v.date),
    categoryId: v.categoryId,
    paidBy: v.paidBy,
    paymentMode: v.paymentMode,
    vendorId: v.vendorId || null,
    quantity: qty && qty > 0 ? qty : null,
    unit: v.unit || undefined,
    rate: v.rate ? toPaise(v.rate) : null,
    phase: v.phase || undefined,
    notes: v.notes || undefined,
    tags: v.tags.split(",").map((t) => t.trim()).filter(Boolean),
    attachments: v.attachments,
  };
}

export function ExpenseForm({ projectId, expense, onDone }: { projectId: string; expense?: Expense; onDone?: () => void }) {
  const router = useRouter();
  const qc = useQueryClient();
  const me = useCurrentUser();
  const { data: bundle, can, categoryById } = useProject(projectId);
  const [showMore, setShowMore] = useState(Boolean(expense && (expense.quantity || expense.phase || expense.notes || expense.tags?.length)));
  const [saving, setSaving] = useState(false);
  const editing = Boolean(expense);

  const { register, control, handleSubmit, watch, setValue, formState, reset } = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      amount: expense ? String(fromPaise(expense.amount)) : "",
      title: expense?.title ?? "",
      categoryId: expense?.categoryId ?? "",
      date: expense ? expense.date.slice(0, 10) : today(),
      paidBy: expense?.paidBy ?? me.id,
      status: expense?.status ?? "paid",
      paidAmount: expense && expense.status === "partial" ? String(fromPaise(expense.paidAmount)) : "",
      paymentMode: expense?.paymentMode ?? "upi",
      vendorId: expense?.vendorId ?? null,
      quantity: expense?.quantity ? String(expense.quantity) : "",
      unit: expense?.unit ?? "",
      rate: expense?.rate ? String(fromPaise(expense.rate)) : "",
      phase: expense?.phase ?? "",
      notes: expense?.notes ?? "",
      tags: expense?.tags?.join(", ") ?? "",
      attachments: expense?.attachments ?? [],
    },
  });

  // Quantity × rate fills the amount.
  const [quantity, rate, status] = watch(["quantity", "rate", "status"]);
  useEffect(() => {
    const q = Number(quantity);
    const r = toPaise(rate || "");
    if (q > 0 && r > 0) setValue("amount", String(fromPaise(Math.round(q * r))), { shouldValidate: true });
  }, [quantity, rate, setValue]);

  const onSubmit = handleSubmit(async (values) => {
    const categoryName = categoryById.get(values.categoryId)?.name ?? "Expense";
    const body = toPayload(values, categoryName);
    setSaving(true);
    try {
      if (editing) {
        await api(`/api/projects/${projectId}/expenses/${expense!._id}`, { method: "PATCH", json: body });
        toast.success("Expense updated");
      } else {
        const payload = { ...body, clientId: crypto.randomUUID() };
        // Validate with the server's own schema first, so nothing invalid sits in the offline queue.
        const check = expenseCreateSchema.safeParse(payload);
        if (!check.success) throw new Error(check.error.issues[0]?.message ?? "Invalid expense");
        try {
          if (!navigator.onLine) throw new ApiClientError("offline", 0, true);
          await api(`/api/projects/${projectId}/expenses`, { method: "POST", json: payload });
          toast.success(`${formatMoney(body.amount)} added`, { description: body.title });
        } catch (e) {
          if (!(e instanceof ApiClientError && e.isNetwork)) throw e;
          await enqueueExpense(projectId, payload);
          toast.message("Saved offline", { description: "It will sync automatically when you are back online." });
        }
      }
      qc.invalidateQueries({ queryKey: ["expenses", projectId] });
      qc.invalidateQueries({ queryKey: ["stats", projectId] });
      qc.invalidateQueries({ queryKey: ["vendors", projectId] });
      qc.invalidateQueries({ queryKey: ["expense", projectId] });
      qc.invalidateQueries({ queryKey: ["projects"] });
      if (onDone) onDone();
      else if (editing) router.back();
      else {
        reset();
        router.push(`/p/${projectId}/expenses`);
      }
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setSaving(false);
    }
  });

  const categories = bundle?.categories ?? [];
  const members = bundle?.members ?? [];
  const { errors } = formState;

  return (
    <form onSubmit={onSubmit} className="space-y-5" noValidate>
      {/* Amount first, big, numeric keypad */}
      <div>
        <Label htmlFor="amount">Amount</Label>
        <div className="flex items-center rounded-2xl border bg-card px-4 focus-within:border-ring focus-within:ring-2 focus-within:ring-ring/30">
          <span className="text-3xl font-semibold text-muted-foreground">₹</span>
          <input
            id="amount"
            inputMode="decimal"
            autoComplete="off"
            autoFocus={!editing}
            placeholder="0"
            className="tabular h-16 w-full bg-transparent px-2 text-3xl font-semibold outline-none"
            {...register("amount")}
          />
        </div>
        <FieldError message={errors.amount?.message} />
      </div>

      <div>
        <Label>Category</Label>
        <Controller
          control={control}
          name="categoryId"
          render={({ field }) => (
            <div className="no-scrollbar -mx-1 max-h-44 overflow-y-auto px-1">
              <Chips options={categories.map((c) => ({ value: c._id, label: c.name, color: c.color }))} value={field.value} onChange={field.onChange} />
            </div>
          )}
        />
        <FieldError message={errors.categoryId?.message} />
      </div>

      <div>
        <Label htmlFor="title">Title</Label>
        <Input id="title" placeholder="e.g. 50 bags cement (optional)" {...register("title")} />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <Label htmlFor="date">Date</Label>
          <Input id="date" type="date" max={today()} {...register("date")} />
          <FieldError message={errors.date?.message} />
        </div>
        <div>
          <Label htmlFor="paidBy">Paid by</Label>
          <Select id="paidBy" {...register("paidBy")}>
            {members.map((m) => (
              <option key={m.userId} value={m.userId}>
                {m.userId === me.id ? `${m.name} (me)` : m.name}
              </option>
            ))}
            {members.length === 0 && <option value={me.id}>{me.name} (me)</option>}
          </Select>
        </div>
      </div>

      <div>
        <Label>Vendor / Supplier</Label>
        <Controller
          control={control}
          name="vendorId"
          render={({ field }) => (
            <VendorPicker projectId={projectId} value={field.value} onChange={field.onChange} canCreate={can("manageVendors")} />
          )}
        />
      </div>

      <div>
        <Label>Payment mode</Label>
        <Controller
          control={control}
          name="paymentMode"
          render={({ field }) => (
            <Chips options={PAYMENT_MODES.map((m) => ({ value: m, label: PAYMENT_MODE_LABELS[m] }))} value={field.value} onChange={field.onChange} />
          )}
        />
      </div>

      <div>
        <Label>Status</Label>
        <Controller
          control={control}
          name="status"
          render={({ field }) => (
            <Chips options={EXPENSE_STATUSES.map((s) => ({ value: s, label: STATUS_LABELS[s] }))} value={field.value} onChange={field.onChange} />
          )}
        />
        {status === "partial" && (
          <div className="mt-3">
            <Label htmlFor="paidAmount">Amount paid so far (₹)</Label>
            <Input id="paidAmount" inputMode="decimal" {...register("paidAmount")} />
            <FieldError message={errors.paidAmount?.message} />
          </div>
        )}
      </div>

      <div>
        <Label>Receipts / bills</Label>
        <Controller
          control={control}
          name="attachments"
          render={({ field }) => <ReceiptUploader projectId={projectId} value={field.value} onChange={field.onChange} />}
        />
      </div>

      <div className="rounded-2xl border">
        <button type="button" onClick={() => setShowMore((s) => !s)} className="flex w-full items-center justify-between px-4 py-3 font-medium">
          More details
          <ChevronDown className={cn("h-5 w-5 transition-transform", showMore && "rotate-180")} />
        </button>
        {showMore && (
          <div className="space-y-4 border-t p-4">
            <div className="grid grid-cols-3 gap-3">
              <div>
                <Label htmlFor="quantity">Quantity</Label>
                <Input id="quantity" inputMode="decimal" placeholder="50" {...register("quantity")} />
              </div>
              <div>
                <Label htmlFor="unit">Unit</Label>
                <Input id="unit" list="units" placeholder="bags" {...register("unit")} />
                <datalist id="units">
                  {UNITS.map((u) => (
                    <option key={u} value={u} />
                  ))}
                </datalist>
              </div>
              <div>
                <Label htmlFor="rate">Rate (₹)</Label>
                <Input id="rate" inputMode="decimal" placeholder="380" {...register("rate")} />
                <FieldError message={errors.rate?.message} />
              </div>
            </div>
            <div>
              <Label htmlFor="phase">Construction phase</Label>
              <Select id="phase" {...register("phase")}>
                <option value="">Not set</option>
                {PHASES.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <Label htmlFor="tags">Tags</Label>
              <Input id="tags" placeholder="ground floor, urgent" {...register("tags")} />
              <p className="mt-1 text-xs text-muted-foreground">Separate with commas</p>
            </div>
            <div>
              <Label htmlFor="notes">Notes</Label>
              <Textarea id="notes" rows={3} {...register("notes")} />
            </div>
          </div>
        )}
      </div>

      <div className="sticky bottom-20 z-10 flex gap-2 md:bottom-4">
        {editing && (
          <Button type="button" variant="outline" size="lg" onClick={() => (onDone ? onDone() : router.back())}>
            Cancel
          </Button>
        )}
        <Button type="submit" size="lg" className="flex-1 shadow-lg" loading={saving}>
          {editing ? "Save changes" : "Save expense"}
        </Button>
      </div>
    </form>
  );
}
