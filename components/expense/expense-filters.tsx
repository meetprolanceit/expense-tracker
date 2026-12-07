"use client";

import { Button, Input, Label, Select } from "@/components/ui";
import type { Category, Member, Vendor } from "@/lib/client/types";
import { EXPENSE_STATUSES, PAYMENT_MODES, PAYMENT_MODE_LABELS, PHASES, STATUS_LABELS } from "@/lib/constants";

export type Filters = {
  from?: string;
  to?: string;
  categoryId?: string;
  phase?: string;
  paidBy?: string;
  vendorId?: string;
  paymentMode?: string;
  status?: string;
  q?: string;
};

export const FILTER_KEYS: (keyof Filters)[] = ["from", "to", "categoryId", "phase", "paidBy", "vendorId", "paymentMode", "status", "q"];

/** Turns UI filters (YYYY-MM-DD dates) into API query params (full-day ISO ranges). */
export function filtersToParams(f: Filters): Record<string, string | undefined> {
  return {
    ...f,
    from: f.from ? `${f.from}T00:00:00.000Z` : undefined,
    to: f.to ? `${f.to}T23:59:59.999Z` : undefined,
  };
}

export function activeFilterCount(f: Filters) {
  return FILTER_KEYS.filter((k) => k !== "q" && f[k]).length;
}

const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/** Quick date ranges, including the Indian financial year (April–March). */
export function datePresets() {
  const now = new Date();
  const y = now.getFullYear();
  const m = now.getMonth();
  const fyStart = m >= 3 ? y : y - 1;
  return [
    { label: "This month", from: ymd(new Date(y, m, 1)), to: ymd(new Date(y, m + 1, 0)) },
    { label: "Last month", from: ymd(new Date(y, m - 1, 1)), to: ymd(new Date(y, m, 0)) },
    { label: "Last 3 months", from: ymd(new Date(y, m - 2, 1)), to: ymd(new Date(y, m + 1, 0)) },
    { label: `FY ${fyStart}-${String(fyStart + 1).slice(2)}`, from: `${fyStart}-04-01`, to: `${fyStart + 1}-03-31` },
    { label: "All time", from: "", to: "" },
  ];
}

export function ExpenseFilterFields({
  value,
  onChange,
  categories,
  members,
  vendors,
}: {
  value: Filters;
  onChange: (f: Filters) => void;
  categories: Category[];
  members: Member[];
  vendors: Vendor[];
}) {
  const set = (k: keyof Filters, v: string) => onChange({ ...value, [k]: v || undefined });
  return (
    <div className="space-y-4">
      <div>
        <Label>Date range</Label>
        <div className="mb-2 flex flex-wrap gap-2">
          {datePresets().map((p) => (
            <Button
              key={p.label}
              type="button"
              size="sm"
              variant={value.from === (p.from || undefined) && value.to === (p.to || undefined) ? "primary" : "outline"}
              onClick={() => onChange({ ...value, from: p.from || undefined, to: p.to || undefined })}
            >
              {p.label}
            </Button>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-2">
          <Input type="date" aria-label="From" value={value.from ?? ""} onChange={(e) => set("from", e.target.value)} />
          <Input type="date" aria-label="To" value={value.to ?? ""} onChange={(e) => set("to", e.target.value)} />
        </div>
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <Label>Category</Label>
          <Select value={value.categoryId ?? ""} onChange={(e) => set("categoryId", e.target.value)}>
            <option value="">All categories</option>
            {categories.map((c) => (
              <option key={c._id} value={c._id}>
                {c.name}
              </option>
            ))}
          </Select>
        </div>
        <div>
          <Label>Phase</Label>
          <Select value={value.phase ?? ""} onChange={(e) => set("phase", e.target.value)}>
            <option value="">All phases</option>
            {PHASES.map((p) => (
              <option key={p}>{p}</option>
            ))}
          </Select>
        </div>
        <div>
          <Label>Paid by</Label>
          <Select value={value.paidBy ?? ""} onChange={(e) => set("paidBy", e.target.value)}>
            <option value="">Everyone</option>
            {members.map((m) => (
              <option key={m.userId} value={m.userId}>
                {m.name}
              </option>
            ))}
          </Select>
        </div>
        <div>
          <Label>Vendor</Label>
          <Select value={value.vendorId ?? ""} onChange={(e) => set("vendorId", e.target.value)}>
            <option value="">All vendors</option>
            {vendors.map((v) => (
              <option key={v._id} value={v._id}>
                {v.name}
              </option>
            ))}
          </Select>
        </div>
        <div>
          <Label>Payment mode</Label>
          <Select value={value.paymentMode ?? ""} onChange={(e) => set("paymentMode", e.target.value)}>
            <option value="">Any mode</option>
            {PAYMENT_MODES.map((m) => (
              <option key={m} value={m}>
                {PAYMENT_MODE_LABELS[m]}
              </option>
            ))}
          </Select>
        </div>
        <div>
          <Label>Status</Label>
          <Select value={value.status ?? ""} onChange={(e) => set("status", e.target.value)}>
            <option value="">Any status</option>
            {EXPENSE_STATUSES.map((s) => (
              <option key={s} value={s}>
                {STATUS_LABELS[s]}
              </option>
            ))}
          </Select>
        </div>
      </div>
    </div>
  );
}
