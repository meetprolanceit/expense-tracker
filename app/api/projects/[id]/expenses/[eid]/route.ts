import { isValidObjectId, Types } from "mongoose";
import { fail, handler, json, limitWrites, readJson, requireMember } from "@/lib/api";
import { logActivity } from "@/lib/activity";
import { canModifyExpense } from "@/lib/permissions";
import { expenseUpdateSchema } from "@/lib/validations/expense";
import { updateExpense } from "@/lib/services/expenses";
import { formatMoney } from "@/lib/money";
import { Expense } from "@/models/Expense";
import { ActivityLog } from "@/models/ActivityLog";
import { User } from "@/models/User";

type Ctx = { params: Promise<{ id: string; eid: string }> };

async function load(projectId: Types.ObjectId, eid: string) {
  if (!isValidObjectId(eid)) fail(404, "Expense not found");
  const expense = await Expense.findOne({ _id: eid, projectId, isDeleted: false });
  if (!expense) fail(404, "Expense not found");
  return expense!;
}

/** One expense with its edit history. */
export const GET = handler(async (_req: Request, { params }: Ctx) => {
  const { id, eid } = await params;
  const { project, role, user } = await requireMember(id);
  const expense = await load(project._id, eid);
  const history = await ActivityLog.find({ entityId: expense._id }).sort({ createdAt: -1 }).limit(50).lean();
  const users = await User.find({ _id: { $in: history.map((h) => h.userId) } }).select("name").lean();
  const names = new Map(users.map((u) => [String(u._id), u.name]));
  return json({
    expense: { ...expense.toObject(), _id: String(expense._id) },
    canModify: canModifyExpense(role, user.id, expense),
    history: history.map((h) => ({
      _id: String(h._id),
      action: h.action,
      userName: names.get(String(h.userId)) ?? "Someone",
      meta: h.meta,
      createdAt: h.createdAt,
    })),
  });
});

export const PATCH = handler(async (req: Request, { params }: Ctx) => {
  const { id, eid } = await params;
  const { project, role, user } = await requireMember(id);
  limitWrites(user.id);
  const expense = await load(project._id, eid);
  if (!canModifyExpense(role, user.id, expense)) fail(403, "You can only edit expenses you added");
  const raw = (await readJson(req)) as Record<string, unknown>;
  // Validate the merged record so a partial update cannot leave an invalid combination.
  const data = expenseUpdateSchema.parse(raw);
  const merged = { amount: expense.amount, paidAmount: expense.paidAmount, status: expense.status, ...data };
  expenseUpdateSchema.parse(merged);
  const updated = await updateExpense(project, user.id, expense, data);
  return json({ ...updated.toObject(), _id: String(updated._id) });
});

/** Soft delete: the record stays in the database and the activity log. */
export const DELETE = handler(async (_req: Request, { params }: Ctx) => {
  const { id, eid } = await params;
  const { project, role, user } = await requireMember(id);
  const expense = await load(project._id, eid);
  if (!canModifyExpense(role, user.id, expense)) fail(403, "You can only delete expenses you added");
  expense.isDeleted = true;
  expense.set("updatedBy", user.id);
  await expense.save();
  await logActivity({
    projectId: project._id,
    userId: user.id,
    action: "deleted",
    entity: "expense",
    entityId: expense._id,
    meta: { title: expense.title, amount: expense.amount, label: `${formatMoney(expense.amount)} – ${expense.title}` },
  });
  return json({ ok: true });
});

/** Undo a delete (owner, or the editor who created it). */
export const PUT = handler(async (_req: Request, { params }: Ctx) => {
  const { id, eid } = await params;
  const { project, role, user } = await requireMember(id);
  const expense = await Expense.findOne({ _id: eid, projectId: project._id, isDeleted: true });
  if (!expense) fail(404, "Expense not found");
  if (!canModifyExpense(role, user.id, expense!)) fail(403, "Not allowed");
  expense!.isDeleted = false;
  await expense!.save();
  await logActivity({ projectId: project._id, userId: user.id, action: "restored", entity: "expense", entityId: expense!._id, meta: { label: expense!.title } });
  return json({ ok: true });
});
