import { handler, json, limitWrites, readJson, requireMember } from "@/lib/api";
import { expenseCreateSchema, expenseFilterSchema } from "@/lib/validations/expense";
import { buildExpenseQuery, createExpense } from "@/lib/services/expenses";
import { Expense } from "@/models/Expense";

type Ctx = { params: Promise<{ id: string }> };

/** Paginated, filtered list plus the running total of the whole filtered set. */
export const GET = handler(async (req: Request, { params }: Ctx) => {
  const { id } = await params;
  const { project } = await requireMember(id);
  const sp = Object.fromEntries(new URL(req.url).searchParams);
  const f = expenseFilterSchema.parse(sp);
  const query = await buildExpenseQuery(project._id, f);

  const [items, totals] = await Promise.all([
    Expense.find(query)
      .sort({ date: -1, createdAt: -1 })
      .skip((f.page - 1) * f.limit)
      .limit(f.limit)
      .lean(),
    Expense.aggregate([
      { $match: query },
      { $group: { _id: null, amount: { $sum: "$amount" }, paid: { $sum: "$paidAmount" }, count: { $sum: 1 } } },
    ]),
  ]);
  const t = totals[0] ?? { amount: 0, paid: 0, count: 0 };
  return json({
    items: items.map((e) => ({ ...e, _id: String(e._id) })),
    total: { amount: t.amount, paid: t.paid, pending: t.amount - t.paid, count: t.count },
    page: f.page,
    pages: Math.max(1, Math.ceil(t.count / f.limit)),
  });
});

export const POST = handler(async (req: Request, { params }: Ctx) => {
  const { id } = await params;
  const { project, user } = await requireMember(id, "createExpense");
  limitWrites(user.id);
  const data = expenseCreateSchema.parse(await readJson(req));
  const { expense, created } = await createExpense(project, user.id, data);
  return json({ ...expense.toObject(), _id: String(expense._id) }, { status: created ? 201 : 200 });
});
