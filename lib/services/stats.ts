import { Types, type QueryFilter, type HydratedDocument } from "mongoose";
import { Expense, type ExpenseDoc } from "@/models/Expense";
import { User } from "@/models/User";
import { Vendor } from "@/models/Vendor";
import type { ProjectDoc } from "@/models/Project";
import { categoriesForProject } from "./categories";

export const APP_TIMEZONE = process.env.APP_TIMEZONE || "Asia/Kolkata";

function currentMonthKey(tz = APP_TIMEZONE) {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit" }).formatToParts(
    new Date(),
  );
  const y = parts.find((p) => p.type === "year")!.value;
  const m = parts.find((p) => p.type === "month")!.value;
  return `${y}-${m}`;
}

export type Stats = Awaited<ReturnType<typeof computeStats>>;

/**
 * All dashboard numbers in one aggregation ($facet), so every figure is computed from the
 * same snapshot of expenses and the totals always agree with each other.
 */
export async function computeStats(project: HydratedDocument<ProjectDoc>, match?: QueryFilter<ExpenseDoc>) {
  const projectId = project._id as Types.ObjectId;
  const base = match ?? { projectId, isDeleted: false };
  const monthKey = currentMonthKey();
  const monthExpr = { $dateToString: { format: "%Y-%m", date: "$date", timezone: APP_TIMEZONE } };

  const memberIds = project.members.map((m) => m.userId);
  // The aggregate and the lookups it does not depend on run at the same time.
  const [[agg], categories, memberUsers] = await Promise.all([
    Expense.aggregate([
    { $match: base },
    {
      $facet: {
        totals: [
          {
            $group: {
              _id: null,
              amount: { $sum: "$amount" },
              paid: { $sum: "$paidAmount" },
              count: { $sum: 1 },
            },
          },
        ],
        thisMonth: [
          { $match: { $expr: { $eq: [monthExpr, monthKey] } } },
          { $group: { _id: null, amount: { $sum: "$amount" }, count: { $sum: 1 } } },
        ],
        byCategory: [{ $group: { _id: "$categoryId", amount: { $sum: "$amount" }, count: { $sum: 1 } } }],
        byMonth: [{ $group: { _id: monthExpr, amount: { $sum: "$amount" } } }, { $sort: { _id: 1 } }],
        byMember: [{ $group: { _id: "$paidBy", amount: { $sum: "$amount" }, count: { $sum: 1 } } }],
        byPhase: [{ $group: { _id: { $ifNull: ["$phase", "Unassigned"] }, amount: { $sum: "$amount" } } }],
        byPaymentMode: [{ $group: { _id: "$paymentMode", amount: { $sum: "$amount" } } }],
        byVendor: [
          { $match: { vendorId: { $ne: null } } },
          {
            $group: {
              _id: "$vendorId",
              amount: { $sum: "$amount" },
              paid: { $sum: "$paidAmount" },
              count: { $sum: 1 },
            },
          },
        ],
      },
    },
    ]),
    categoriesForProject(projectId),
    User.find({ _id: { $in: memberIds } }).select("name email image").lean(),
  ]);

  const catMap = new Map(categories.map((c) => [String(c._id), c]));
  const catBudget = new Map((project.categoryBudgets ?? []).map((b) => [String(b.categoryId), b.amount ?? 0]));
  const phaseBudget = new Map((project.phaseBudgets ?? []).map((b) => [b.phase!, b.amount ?? 0]));

  // Only people who paid but are no longer members need a second lookup.
  const known = new Set(memberUsers.map((u) => String(u._id)));
  const formerIds = agg.byMember.map((m: { _id: unknown }) => m._id).filter((id: unknown) => !known.has(String(id)));
  const vendorIds = agg.byVendor.map((v: { _id: unknown }) => v._id);
  const [formerUsers, vendors] = await Promise.all([
    formerIds.length ? User.find({ _id: { $in: formerIds } }).select("name email image").lean() : [],
    vendorIds.length ? Vendor.find({ _id: { $in: vendorIds } }).select("name type").lean() : [],
  ]);
  const userMap = new Map([...memberUsers, ...formerUsers].map((u) => [String(u._id), u]));
  const vendorMap = new Map(vendors.map((v) => [String(v._id), v]));

  const totals = agg.totals[0] ?? { amount: 0, paid: 0, count: 0 };

  const byCategory = agg.byCategory
    .map((c: { _id: unknown; amount: number; count: number }) => {
      const cat = catMap.get(String(c._id));
      return {
        categoryId: String(c._id),
        name: cat?.name ?? "Unknown",
        color: cat?.color ?? "#9ca3af",
        amount: c.amount,
        count: c.count,
        budget: catBudget.get(String(c._id)) ?? 0,
      };
    })
    .sort((a: { amount: number }, b: { amount: number }) => b.amount - a.amount);

  // Categories with a budget but no spending yet still show up on the budget page.
  for (const [id, budget] of catBudget) {
    if (!byCategory.some((c: { categoryId: string }) => c.categoryId === id)) {
      const cat = catMap.get(id);
      if (cat) byCategory.push({ categoryId: id, name: cat.name, color: cat.color, amount: 0, count: 0, budget });
    }
  }

  const byPhase = agg.byPhase.map((p: { _id: string; amount: number }) => ({
    phase: p._id,
    amount: p.amount,
    budget: phaseBudget.get(p._id) ?? 0,
  }));
  for (const [phase, budget] of phaseBudget) {
    if (!byPhase.some((p: { phase: string }) => p.phase === phase)) byPhase.push({ phase, amount: 0, budget });
  }

  return {
    currency: project.currency ?? "INR",
    totalBudget: project.totalBudget ?? 0,
    totals: { amount: totals.amount, paid: totals.paid, pending: totals.amount - totals.paid, count: totals.count },
    thisMonth: agg.thisMonth[0] ?? { amount: 0, count: 0 },
    byCategory,
    byMonth: agg.byMonth.map((m: { _id: string; amount: number }) => ({ month: m._id, amount: m.amount })),
    byMember: agg.byMember
      .map((m: { _id: unknown; amount: number; count: number }) => ({
        userId: String(m._id),
        name: userMap.get(String(m._id))?.name ?? "Former member",
        amount: m.amount,
        count: m.count,
      }))
      .sort((a: { amount: number }, b: { amount: number }) => b.amount - a.amount),
    byPhase,
    byPaymentMode: agg.byPaymentMode.map((p: { _id: string; amount: number }) => ({ mode: p._id, amount: p.amount })),
    byVendor: agg.byVendor
      .map((v: { _id: unknown; amount: number; paid: number; count: number }) => ({
        vendorId: String(v._id),
        name: vendorMap.get(String(v._id))?.name ?? "Unknown vendor",
        amount: v.amount,
        paid: v.paid,
        pending: v.amount - v.paid,
        count: v.count,
      }))
      .sort((a: { pending: number }, b: { pending: number }) => b.pending - a.pending),
  };
}
