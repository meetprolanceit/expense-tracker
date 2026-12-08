import { isValidObjectId, Types } from "mongoose";
import { fail, handler, json, limitWrites, readJson, requireMember } from "@/lib/api";
import { logActivity } from "@/lib/activity";
import { canModifyExpense } from "@/lib/permissions";
import { incomeUpdateSchema } from "@/lib/validations/income";
import { updateIncome } from "@/lib/services/income";
import { formatMoney } from "@/lib/money";
import { Income } from "@/models/Income";
import { ActivityLog } from "@/models/ActivityLog";
import { User } from "@/models/User";

type Ctx = { params: Promise<{ id: string; iid: string }> };

async function load(projectId: Types.ObjectId, iid: string, deleted = false) {
  if (!isValidObjectId(iid)) fail(404, "Entry not found");
  const income = await Income.findOne({ _id: iid, projectId, isDeleted: deleted });
  if (!income) fail(404, "Entry not found");
  return income!;
}

export const GET = handler(async (_req: Request, { params }: Ctx) => {
  const { id, iid } = await params;
  const { project, role, user } = await requireMember(id);
  const income = await load(project._id, iid);
  const history = await ActivityLog.find({ entityId: income._id }).sort({ createdAt: -1 }).limit(50).lean();
  const users = await User.find({ _id: { $in: history.map((h) => h.userId) } }).select("name").lean();
  const names = new Map(users.map((u) => [String(u._id), u.name]));
  return json({
    income: { ...income.toObject(), _id: String(income._id) },
    canModify: canModifyExpense(role, user.id, income),
    history: history.map((h) => ({ _id: String(h._id), action: h.action, userName: names.get(String(h.userId)) ?? "Someone", meta: h.meta, createdAt: h.createdAt })),
  });
});

export const PATCH = handler(async (req: Request, { params }: Ctx) => {
  const { id, iid } = await params;
  const { project, role, user } = await requireMember(id);
  limitWrites(user.id);
  const income = await load(project._id, iid);
  if (!canModifyExpense(role, user.id, income)) fail(403, "You can only edit entries you added");
  const data = incomeUpdateSchema.parse(await readJson(req));
  const updated = await updateIncome(project, user.id, income, data);
  return json({ ...updated.toObject(), _id: String(updated._id) });
});

/** Soft delete. */
export const DELETE = handler(async (_req: Request, { params }: Ctx) => {
  const { id, iid } = await params;
  const { project, role, user } = await requireMember(id);
  const income = await load(project._id, iid);
  if (!canModifyExpense(role, user.id, income)) fail(403, "You can only delete entries you added");
  income.isDeleted = true;
  income.set("updatedBy", user.id);
  await income.save();
  await logActivity({ projectId: project._id, userId: user.id, action: "deleted", entity: "income", entityId: income._id, meta: { label: `${formatMoney(income.amount)} – ${income.title}` } });
  return json({ ok: true });
});

/** Undo a delete. */
export const PUT = handler(async (_req: Request, { params }: Ctx) => {
  const { id, iid } = await params;
  const { project, role, user } = await requireMember(id);
  const income = await load(project._id, iid, true);
  if (!canModifyExpense(role, user.id, income)) fail(403, "Not allowed");
  income.isDeleted = false;
  await income.save();
  await logActivity({ projectId: project._id, userId: user.id, action: "restored", entity: "income", entityId: income._id, meta: { label: income.title } });
  return json({ ok: true });
});
