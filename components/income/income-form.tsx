"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button, Chips, FieldError, Input, Label, Select, Textarea } from "@/components/ui";
import { SourcePicker } from "./source-picker";
import { ReceiptUploader } from "@/components/expense/receipts";
import { useCurrentUser } from "@/components/current-user";
import { useProject, useSources } from "@/lib/client/hooks";
import { api, ApiClientError } from "@/lib/client/api";
import type { Attachment, Income } from "@/lib/client/types";
import { enqueueIncome } from "@/lib/offline/syncQueue";
import { incomeCreateSchema } from "@/lib/validations/income";
import { INCOME_STATUSES, INCOME_STATUS_LABELS, PAYMENT_MODES, PAYMENT_MODE_LABELS } from "@/lib/constants";
import { formatMoney, fromPaise, toPaise } from "@/lib/money";

const formSchema = z.object({
  amount: z.string().refine((v) => toPaise(v) > 0, "Enter the amount"),
  sourceId: z.string().min(1, "Choose who it came from"),
  title: z.string().max(200),
  date: z.string().min(1, "Pick a date"),
  status: z.enum(INCOME_STATUSES),
  mode: z.enum(PAYMENT_MODES),
  chequeNumber: z.string().max(30),
  bankName: z.string().max(100),
  reference: z.string().max(100),
  receivedBy: z.string().min(1),
  notes: z.string().max(2000),
  attachments: z.array(z.custom<Attachment>()),
});
type FormValues = z.infer<typeof formSchema>;

const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

export function IncomeForm({ projectId, income, onDone }: { projectId: string; income?: Income; onDone?: () => void }) {
  const router = useRouter();
  const qc = useQueryClient();
  const me = useCurrentUser();
  const { data: bundle, can } = useProject(projectId);
  const { data: sources = [] } = useSources(projectId);
  const [saving, setSaving] = useState(false);
  const editing = Boolean(income);

  const { register, control, handleSubmit, watch, formState } = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      amount: income ? String(fromPaise(income.amount)) : "",
      sourceId: income?.sourceId ?? "",
      title: income?.title ?? "",
      date: income ? income.date.slice(0, 10) : today(),
      status: income?.status ?? "received",
      mode: income?.mode ?? "bank",
      chequeNumber: income?.chequeNumber ?? "",
      bankName: income?.bankName ?? "",
      reference: income?.reference ?? "",
      receivedBy: income?.receivedBy ?? me.id,
      notes: income?.notes ?? "",
      attachments: income?.attachments ?? [],
    },
  });
  const mode = watch("mode");
  const { errors } = formState;

  const onSubmit = handleSubmit(async (v) => {
    const source = sources.find((s) => s._id === v.sourceId);
    const defaultTitle = source?.type === "loan" ? `${source.name} – disbursement` : source?.type === "own" ? "Own contribution" : `From ${source?.name ?? "someone"}`;
    const body = {
      sourceId: v.sourceId,
      title: v.title.trim() || defaultTitle,
      amount: toPaise(v.amount),
      date: `${v.date}T12:00:00.000Z`,
      status: v.status,
      mode: v.mode,
      chequeNumber: v.mode === "cheque" ? v.chequeNumber : undefined,
      bankName: v.mode === "cheque" ? v.bankName : undefined,
      reference: v.reference || undefined,
      receivedBy: v.receivedBy,
      notes: v.notes || undefined,
      attachments: v.attachments,
    };
    setSaving(true);
    try {
      if (editing) {
        await api(`/api/projects/${projectId}/income/${income!._id}`, { method: "PATCH", json: body });
        toast.success("Entry updated");
      } else {
        const payload = { ...body, clientId: crypto.randomUUID() };
        const check = incomeCreateSchema.safeParse(payload);
        if (!check.success) throw new Error(check.error.issues[0]?.message ?? "Invalid entry");
        try {
          if (!navigator.onLine) throw new ApiClientError("offline", 0, true);
          await api(`/api/projects/${projectId}/income`, { method: "POST", json: payload });
          toast.success(`${formatMoney(body.amount)} received`, { description: body.title });
        } catch (e) {
          if (!(e instanceof ApiClientError && e.isNetwork)) throw e;
          await enqueueIncome(projectId, payload);
          toast.message("Saved offline", { description: "It will sync automatically when you are back online." });
        }
      }
      for (const k of ["income", "sources", "income-stats"]) qc.invalidateQueries({ queryKey: [k, projectId] });
      qc.invalidateQueries({ queryKey: ["income-entry", projectId] });
      if (onDone) onDone();
      else router.push(`/p/${projectId}/income`);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setSaving(false);
    }
  });

  return (
    <form onSubmit={onSubmit} className="space-y-5" noValidate>
      <div>
        <Label htmlFor="amount">Amount received</Label>
        <div className="flex items-center rounded-2xl border bg-card px-4 focus-within:border-ring focus-within:ring-2 focus-within:ring-ring/30">
          <span className="text-3xl font-semibold text-muted-foreground">₹</span>
          <input id="amount" inputMode="decimal" autoComplete="off" autoFocus={!editing} placeholder="0" className="tabular h-16 w-full bg-transparent px-2 text-3xl font-semibold outline-none" {...register("amount")} />
        </div>
        <FieldError message={errors.amount?.message} />
      </div>

      <div>
        <Label>Received from</Label>
        <Controller
          control={control}
          name="sourceId"
          render={({ field }) => <SourcePicker projectId={projectId} value={field.value} onChange={field.onChange} canCreate={can("manageSources")} />}
        />
        <FieldError message={errors.sourceId?.message} />
      </div>

      <div>
        <Label htmlFor="title">Title</Label>
        <Input id="title" placeholder="e.g. 1st loan disbursement (optional)" {...register("title")} />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <Label htmlFor="date">Date</Label>
          <Input id="date" type="date" {...register("date")} />
          <FieldError message={errors.date?.message} />
        </div>
        <div>
          <Label htmlFor="receivedBy">Received by</Label>
          <Select id="receivedBy" {...register("receivedBy")}>
            {(bundle?.members ?? []).map((m) => (
              <option key={m.userId} value={m.userId}>
                {m.userId === me.id ? `${m.name} (me)` : m.name}
              </option>
            ))}
            {!bundle?.members.length && <option value={me.id}>{me.name} (me)</option>}
          </Select>
        </div>
      </div>

      <div>
        <Label>Mode</Label>
        <Controller
          control={control}
          name="mode"
          render={({ field }) => <Chips options={PAYMENT_MODES.map((m) => ({ value: m, label: PAYMENT_MODE_LABELS[m] }))} value={field.value} onChange={field.onChange} />}
        />
      </div>

      {mode === "cheque" && (
        <div className="grid grid-cols-2 gap-3">
          <div>
            <Label htmlFor="chequeNumber">Cheque number</Label>
            <Input id="chequeNumber" inputMode="numeric" {...register("chequeNumber")} />
          </div>
          <div>
            <Label htmlFor="bankName">Bank</Label>
            <Input id="bankName" placeholder="HDFC" {...register("bankName")} />
          </div>
        </div>
      )}

      <div>
        <Label>Status</Label>
        <Controller
          control={control}
          name="status"
          render={({ field }) => <Chips options={INCOME_STATUSES.map((s) => ({ value: s, label: INCOME_STATUS_LABELS[s] }))} value={field.value} onChange={field.onChange} />}
        />
        <p className="mt-1 text-xs text-muted-foreground">Pending entries (e.g. a cheque not cleared yet) are not counted in the balance.</p>
      </div>

      <div>
        <Label htmlFor="reference">Reference / UTR</Label>
        <Input id="reference" placeholder="Transaction or disbursement number" {...register("reference")} />
      </div>

      <div>
        <Label>Proof (cheque photo, bank letter)</Label>
        <Controller control={control} name="attachments" render={({ field }) => <ReceiptUploader projectId={projectId} value={field.value} onChange={field.onChange} />} />
      </div>

      <div>
        <Label htmlFor="notes">Notes</Label>
        <Textarea id="notes" rows={2} {...register("notes")} />
      </div>

      <div className="sticky bottom-20 z-10 flex gap-2 md:bottom-4">
        {editing && (
          <Button type="button" variant="outline" size="lg" onClick={() => (onDone ? onDone() : router.back())}>
            Cancel
          </Button>
        )}
        <Button type="submit" size="lg" className="flex-1 shadow-lg" loading={saving}>
          {editing ? "Save changes" : "Save money received"}
        </Button>
      </div>
    </form>
  );
}
