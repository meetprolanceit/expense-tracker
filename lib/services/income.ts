import { Types, type HydratedDocument, type QueryFilter } from "mongoose";
import { Income, type IncomeDoc } from "@/models/Income";
import { FundSource } from "@/models/FundSource";
import { Expense } from "@/models/Expense";
import { User } from "@/models/User";
import type { ProjectDoc } from "@/models/Project";
import { fail } from "@/lib/api";
import { logActivity } from "@/lib/activity";
import { formatMoney } from "@/lib/money";
import { APP_TIMEZONE } from "./stats";
import type { IncomeCreate, IncomeFilter } from "@/lib/validations/income";

type ProjectLike = HydratedDocument<ProjectDoc>;
const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Mongo filter for the income list, totals and export. Always scoped to one project. */
export async function buildIncomeQuery(projectId: Types.ObjectId, f: Partial<IncomeFilter>) {
  const q: QueryFilter<IncomeDoc> = { projectId, isDeleted: false };
  if (f.from || f.to) {
    q.date = {};
    if (f.from) q.date.$gte = f.from;
    if (f.to) q.date.$lte = f.to;
  }
  if (f.sourceId) q.sourceId = new Types.ObjectId(f.sourceId);
  if (f.sourceType) {
    const ids = await FundSource.find({ projectId, type: f.sourceType }).select("_id").lean();
    q.sourceId = f.sourceId ? q.sourceId : { $in: ids.map((s) => s._id) };
  }
  if (f.receivedBy) q.receivedBy = new Types.ObjectId(f.receivedBy);
  if (f.status) q.status = f.status;
  if (f.mode) q.mode = f.mode;
  if (f.q) {
    const rx = new RegExp(escapeRegex(f.q), "i");
    const sources = await FundSource.find({ projectId, name: rx }).select("_id").lean();
    q.$or = [
      { title: rx },
      { notes: rx },
      { chequeNumber: rx },
      { reference: rx },
      ...(sources.length ? [{ sourceId: { $in: sources.map((s) => s._id) } }] : []),
    ];
  }
  return q;
}

async function validateRefs(project: ProjectLike, data: Partial<IncomeCreate>) {
  if (data.sourceId && !(await FundSource.exists({ _id: data.sourceId, projectId: project._id }))) {
    fail(400, "Unknown source");
  }
  if (data.receivedBy && !project.members.some((m) => String(m.userId) === data.receivedBy)) {
    fail(400, "Received by must be a project member");
  }
}

/** Idempotent on clientId, like expenses, so offline retries never duplicate. */
export async function createIncome(project: ProjectLike, userId: string, data: IncomeCreate) {
  const existing = await Income.findOne({ clientId: data.clientId });
  if (existing) {
    if (String(existing.projectId) !== String(project._id)) fail(409, "Duplicate client id");
    return { income: existing, created: false };
  }
  await validateRefs(project, data);
  try {
    const income = await Income.create({
      ...data,
      projectId: project._id,
      receivedBy: data.receivedBy ?? userId,
      createdBy: userId,
      updatedBy: userId,
    });
    await logActivity({
      projectId: project._id,
      userId,
      action: "created",
      entity: "income",
      entityId: income._id,
      meta: { title: income.title, amount: income.amount, label: `${formatMoney(income.amount)} – ${income.title}` },
    });
    return { income, created: true };
  } catch (e: unknown) {
    if ((e as { code?: number }).code === 11000) {
      const winner = await Income.findOne({ clientId: data.clientId });
      if (winner && String(winner.projectId) === String(project._id)) return { income: winner, created: false };
    }
    throw e;
  }
}

const TRACKED = ["title", "amount", "date", "status", "mode", "sourceId", "chequeNumber", "bankName", "reference", "receivedBy", "notes"] as const;

export async function updateIncome(project: ProjectLike, userId: string, income: HydratedDocument<IncomeDoc>, data: Partial<IncomeCreate>) {
  await validateRefs(project, data);
  const before = income.toObject() as Record<string, unknown>;
  Object.assign(income, data);
  income.updatedBy = new Types.ObjectId(userId);
  const changes: Record<string, { from: unknown; to: unknown }> = {};
  for (const k of TRACKED) {
    const to = (income as unknown as Record<string, unknown>)[k] ?? null;
    if (JSON.stringify(before[k] ?? null) !== JSON.stringify(to)) changes[k] = { from: before[k] ?? null, to };
  }
  await income.save();
  if (Object.keys(changes).length) {
    await logActivity({ projectId: project._id, userId, action: "updated", entity: "income", entityId: income._id, meta: { title: income.title, changes, label: income.title } });
  }
  return income;
}

export type IncomeStats = Awaited<ReturnType<typeof computeIncomeStats>>;

/**
 * Money-received figures. "Balance in hand" = money received − money actually paid out
 * on expenses (paidAmount, so unpaid bills don't reduce it).
 */
export async function computeIncomeStats(project: ProjectLike, match?: QueryFilter<IncomeDoc>) {
  const projectId = project._id as Types.ObjectId;
  const base = match ?? { projectId, isDeleted: false };
  const monthExpr = { $dateToString: { format: "%Y-%m", date: "$date", timezone: APP_TIMEZONE } };
  const recv = { $cond: [{ $eq: ["$status", "received"] }, "$amount", 0] };
  const pend = { $cond: [{ $eq: ["$status", "pending"] }, "$amount", 0] };

  const [[agg], [paidOut], sources] = await Promise.all([
    Income.aggregate([
      { $match: base },
      {
        $facet: {
          totals: [{ $group: { _id: null, received: { $sum: recv }, pending: { $sum: pend }, count: { $sum: 1 } } }],
          bySource: [{ $group: { _id: "$sourceId", received: { $sum: recv }, pending: { $sum: pend }, count: { $sum: 1 }, lastDate: { $max: "$date" } } }],
          byMember: [{ $match: { status: "received" } }, { $group: { _id: "$receivedBy", amount: { $sum: "$amount" }, count: { $sum: 1 } } }],
          byMonth: [{ $match: { status: "received" } }, { $group: { _id: monthExpr, amount: { $sum: "$amount" } } }, { $sort: { _id: 1 } }],
          byMode: [{ $match: { status: "received" } }, { $group: { _id: "$mode", amount: { $sum: "$amount" } } }],
        },
      },
    ]),
    Expense.aggregate([{ $match: { projectId, isDeleted: false } }, { $group: { _id: null, paid: { $sum: "$paidAmount" } } }]),
    FundSource.find({ projectId }).lean(),
  ]);

  const srcMap = new Map(sources.map((s) => [String(s._id), s]));
  const users = await User.find({ _id: { $in: agg.byMember.map((m: { _id: unknown }) => m._id) } }).select("name").lean();
  const names = new Map(users.map((u) => [String(u._id), u.name]));
  const totals = agg.totals[0] ?? { received: 0, pending: 0, count: 0 };

  const bySource = agg.bySource
    .map((s: { _id: unknown; received: number; pending: number; count: number; lastDate: Date }) => {
      const src = srcMap.get(String(s._id));
      return {
        sourceId: String(s._id),
        name: src?.name ?? "Unknown",
        type: src?.type ?? "other",
        sanctioned: src?.sanctionedAmount ?? 0,
        received: s.received,
        pending: s.pending,
        count: s.count,
        lastDate: s.lastDate,
      };
    })
    .sort((a: { received: number }, b: { received: number }) => b.received - a.received);

  const byType = new Map<string, { type: string; received: number; pending: number }>();
  for (const s of bySource) {
    const t = byType.get(s.type) ?? { type: s.type, received: 0, pending: 0 };
    t.received += s.received;
    t.pending += s.pending;
    byType.set(s.type, t);
  }

  // Loans: sanctioned vs disbursed, including loans with nothing disbursed yet.
  const loans = sources
    .filter((s) => s.type === "loan" && !s.isDeleted)
    .map((s) => {
      const r = bySource.find((b: { sourceId: string }) => b.sourceId === String(s._id));
      return { sourceId: String(s._id), name: s.name, bankName: s.bankName ?? "", sanctioned: s.sanctionedAmount ?? 0, disbursed: r?.received ?? 0, pending: r?.pending ?? 0 };
    });

  const paid = paidOut?.paid ?? 0;
  return {
    totals: { received: totals.received, pending: totals.pending, count: totals.count },
    paidOut: paid,
    balance: totals.received - paid,
    bySource,
    byType: [...byType.values()].sort((a, b) => b.received - a.received),
    loans,
    byMember: agg.byMember.map((m: { _id: unknown; amount: number; count: number }) => ({ userId: String(m._id), name: names.get(String(m._id)) ?? "Former member", amount: m.amount, count: m.count })),
    byMonth: agg.byMonth.map((m: { _id: string; amount: number }) => ({ month: m._id, amount: m.amount })),
    byMode: agg.byMode.map((m: { _id: string; amount: number }) => ({ mode: m._id, amount: m.amount })),
  };
}
