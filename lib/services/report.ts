import type { HydratedDocument } from "mongoose";
import { Expense } from "@/models/Expense";
import { User } from "@/models/User";
import { Vendor } from "@/models/Vendor";
import type { ProjectDoc } from "@/models/Project";
import { buildExpenseQuery } from "./expenses";
import { categoriesForProject } from "./categories";
import type { ExpenseFilter } from "@/lib/validations/expense";
import { PAYMENT_MODE_LABELS, STATUS_LABELS, type PaymentMode, type ExpenseStatus } from "@/lib/constants";

export type ReportRow = {
  date: Date;
  title: string;
  category: string;
  phase: string;
  vendor: string;
  paidBy: string;
  paymentMode: string;
  status: string;
  quantity: string;
  amount: number; // paise
  paidAmount: number; // paise
  notes: string;
};

export type ReportData = {
  projectName: string;
  currency: string;
  generatedAt: Date;
  filterLabel: string;
  rows: ReportRow[];
  categoryTotals: { name: string; amount: number; count: number }[];
  total: number;
  paid: number;
};

/** Loads every expense matching the filters, flattened for Excel/PDF. Totals come from the same rows. */
export async function buildReport(project: HydratedDocument<ProjectDoc>, f: Partial<ExpenseFilter>): Promise<ReportData> {
  const query = await buildExpenseQuery(project._id, f);
  const expenses = await Expense.find(query).sort({ date: 1, createdAt: 1 }).lean();
  const [cats, users, vendors] = await Promise.all([
    categoriesForProject(project._id),
    User.find({ _id: { $in: [...new Set(expenses.map((e) => String(e.paidBy)))] } }).select("name").lean(),
    Vendor.find({ projectId: project._id }).select("name").lean(),
  ]);
  const catName = new Map(cats.map((c) => [String(c._id), c.name]));
  const userName = new Map(users.map((u) => [String(u._id), u.name]));
  const vendorName = new Map(vendors.map((v) => [String(v._id), v.name]));

  const rows: ReportRow[] = expenses.map((e) => ({
    date: e.date,
    title: e.title,
    category: catName.get(String(e.categoryId)) ?? "Unknown",
    phase: e.phase ?? "",
    vendor: e.vendorId ? vendorName.get(String(e.vendorId)) ?? "" : "",
    paidBy: userName.get(String(e.paidBy)) ?? "",
    paymentMode: PAYMENT_MODE_LABELS[e.paymentMode as PaymentMode] ?? e.paymentMode ?? "",
    status: STATUS_LABELS[e.status as ExpenseStatus] ?? e.status ?? "",
    quantity: e.quantity ? `${e.quantity} ${e.unit ?? ""}`.trim() : "",
    amount: e.amount,
    paidAmount: e.paidAmount,
    notes: e.notes ?? "",
  }));

  const byCat = new Map<string, { amount: number; count: number }>();
  for (const r of rows) {
    const c = byCat.get(r.category) ?? { amount: 0, count: 0 };
    c.amount += r.amount;
    c.count++;
    byCat.set(r.category, c);
  }

  const parts: string[] = [];
  if (f.from || f.to) {
    const fmt = (d?: Date) => (d ? d.toISOString().slice(0, 10) : "…");
    parts.push(`${fmt(f.from)} to ${fmt(f.to)}`);
  }
  if (f.categoryId) parts.push(`Category: ${catName.get(f.categoryId) ?? ""}`);
  if (f.phase) parts.push(`Phase: ${f.phase}`);
  if (f.vendorId) parts.push(`Vendor: ${vendorName.get(f.vendorId) ?? ""}`);
  if (f.status) parts.push(`Status: ${STATUS_LABELS[f.status]}`);
  if (f.paymentMode) parts.push(`Mode: ${PAYMENT_MODE_LABELS[f.paymentMode]}`);
  if (f.q) parts.push(`Search: "${f.q}"`);

  return {
    projectName: project.name,
    currency: project.currency ?? "INR",
    generatedAt: new Date(),
    filterLabel: parts.length ? parts.join(" · ") : "All expenses",
    rows,
    categoryTotals: [...byCat.entries()]
      .map(([name, v]) => ({ name, ...v }))
      .sort((a, b) => b.amount - a.amount),
    total: rows.reduce((a, r) => a + r.amount, 0),
    paid: rows.reduce((a, r) => a + r.paidAmount, 0),
  };
}
