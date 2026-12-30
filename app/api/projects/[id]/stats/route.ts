import { handler, json, requireMember } from "@/lib/api";
import { computeStats } from "@/lib/services/stats";
import { buildExpenseQuery } from "@/lib/services/expenses";
import { expenseFilterSchema } from "@/lib/validations/expense";
import { Expense } from "@/models/Expense";
import { User } from "@/models/User";

type Ctx = { params: Promise<{ id: string }> };

/** Dashboard totals and chart data. Accepts the same filters as the expense list (for reports). */
export const GET = handler(async (req: Request, { params }: Ctx) => {
  const { id } = await params;
  const { project } = await requireMember(id);
  const sp = Object.fromEntries(new URL(req.url).searchParams);
  const hasFilters = Object.keys(sp).some((k) => !["recent"].includes(k));
  const match = hasFilters ? await buildExpenseQuery(project._id, expenseFilterSchema.parse(sp)) : undefined;
  const [stats, recent] = await Promise.all([
    computeStats(project, match),
    Expense.find({ projectId: project._id, isDeleted: false })
      .sort({ date: -1, createdAt: -1 })
      .limit(Number(sp.recent) || 8)
      .lean(),
  ]);
  const users = await User.find({ _id: { $in: recent.map((r) => r.paidBy) } }).select("name").lean();
  const names = new Map(users.map((u) => [String(u._id), u.name]));

  return json({
    ...stats,
    recent: recent.map((e) => ({ ...e, _id: String(e._id), paidByName: names.get(String(e.paidBy)) ?? "" })),
  });
});
