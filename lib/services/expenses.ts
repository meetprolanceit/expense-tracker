import { Types, type QueryFilter, type HydratedDocument } from "mongoose";
import { Expense, type ExpenseDoc } from "@/models/Expense";
import { Vendor } from "@/models/Vendor";
import type { ProjectDoc } from "@/models/Project";
import { fail } from "@/lib/api";
import { categoryBelongsToProject } from "./categories";
import { normalisePaid, type ExpenseCreate, type ExpenseFilter } from "@/lib/validations/expense";
import { logActivity } from "@/lib/activity";
import { formatMoney } from "@/lib/money";

type ProjectLike = HydratedDocument<ProjectDoc>;

const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Builds the Mongo filter for the expense list, export and filtered totals. Always scoped to one project. */
export async function buildExpenseQuery(projectId: Types.ObjectId, f: Partial<ExpenseFilter>) {
  const q: QueryFilter<ExpenseDoc> = { projectId, isDeleted: false };
  if (f.from || f.to) {
    q.date = {};
    if (f.from) q.date.$gte = f.from;
    if (f.to) q.date.$lte = f.to;
  }
  if (f.categoryId) q.categoryId = new Types.ObjectId(f.categoryId);
  if (f.phase) q.phase = f.phase;
  if (f.paidBy) q.paidBy = new Types.ObjectId(f.paidBy);
  if (f.vendorId) q.vendorId = new Types.ObjectId(f.vendorId);
  if (f.paymentMode) q.paymentMode = f.paymentMode;
  if (f.status) q.status = f.status;
  if (f.q) {
    // Regex instead of $text so a search also matches vendor names and partial words.
    const rx = new RegExp(escapeRegex(f.q), "i");
    const vendors = await Vendor.find({ projectId, name: rx }).select("_id").lean();
    q.$or = [
      { title: rx },
      { notes: rx },
      { description: rx },
      { tags: rx },
      ...(vendors.length ? [{ vendorId: { $in: vendors.map((v) => v._id) } }] : []),
    ];
  }
  return q;
}

/** Checks that category, vendor and paidBy all belong to this project. */
async function validateRefs(project: ProjectLike, data: Partial<ExpenseCreate>) {
  if (data.categoryId && !(await categoryBelongsToProject(data.categoryId, project._id))) {
    fail(400, "Unknown category");
  }
  if (data.vendorId) {
    const v = await Vendor.exists({ _id: data.vendorId, projectId: project._id });
    if (!v) fail(400, "Unknown vendor");
  }
  if (data.paidBy && !project.members.some((m) => String(m.userId) === data.paidBy)) {
    fail(400, "Paid by must be a project member");
  }
}

/**
 * Creates an expense. Idempotent on clientId: a retry from an offline device returns the
 * existing expense instead of creating a duplicate.
 */
export async function createExpense(project: ProjectLike, userId: string, data: ExpenseCreate) {
  const existing = await Expense.findOne({ clientId: data.clientId });
  if (existing) {
    if (String(existing.projectId) !== String(project._id)) fail(409, "Duplicate client id");
    return { expense: existing, created: false };
  }
  await validateRefs(project, data);
  try {
    const expense = await Expense.create({
      ...data,
      projectId: project._id,
      paidBy: data.paidBy ?? userId,
      paidAmount: normalisePaid(data.status, data.amount, data.paidAmount),
      vendorId: data.vendorId || null,
      createdBy: userId,
      updatedBy: userId,
    });
    await logActivity({
      projectId: project._id,
      userId,
      action: "created",
      entity: "expense",
      entityId: expense._id,
      meta: { title: expense.title, amount: expense.amount, label: `${formatMoney(expense.amount)} – ${expense.title}` },
    });
    return { expense, created: true };
  } catch (e: unknown) {
    // Two requests with the same clientId raced each other: return the winner.
    if ((e as { code?: number }).code === 11000) {
      const winner = await Expense.findOne({ clientId: data.clientId });
      if (winner && String(winner.projectId) === String(project._id)) return { expense: winner, created: false };
    }
    throw e;
  }
}

const TRACKED_FIELDS = [
  "title", "amount", "paidAmount", "status", "date", "categoryId", "phase", "vendorId",
  "paidBy", "paymentMode", "quantity", "unit", "rate", "notes", "description", "subCategory", "tags",
] as const;

export async function updateExpense(
  project: ProjectLike,
  userId: string,
  expense: HydratedDocument<ExpenseDoc>,
  data: Partial<ExpenseCreate>,
) {
  await validateRefs(project, data);
  const changes: Record<string, { from: unknown; to: unknown }> = {};
  const before = expense.toObject() as Record<string, unknown>;

  Object.assign(expense, data);
  if (data.vendorId === null) expense.vendorId = null;
  expense.paidAmount = normalisePaid(expense.status, expense.amount, data.paidAmount ?? expense.paidAmount);
  expense.updatedBy = new Types.ObjectId(userId);

  for (const k of TRACKED_FIELDS) {
    const a = JSON.stringify(before[k] ?? null);
    const b = JSON.stringify((expense as unknown as Record<string, unknown>)[k] ?? null);
    if (a !== b) changes[k] = { from: before[k] ?? null, to: (expense as unknown as Record<string, unknown>)[k] ?? null };
  }
  await expense.save();
  if (Object.keys(changes).length) {
    await logActivity({
      projectId: project._id,
      userId,
      action: "updated",
      entity: "expense",
      entityId: expense._id,
      meta: { title: expense.title, changes, label: expense.title },
    });
  }
  return expense;
}

export function serializeExpense(e: Record<string, unknown> & { _id: unknown }) {
  return { ...e, _id: String(e._id) };
}
