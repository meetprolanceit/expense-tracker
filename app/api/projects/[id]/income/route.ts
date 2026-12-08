import { handler, json, limitWrites, readJson, requireMember } from "@/lib/api";
import { incomeCreateSchema, incomeFilterSchema } from "@/lib/validations/income";
import { buildIncomeQuery, createIncome } from "@/lib/services/income";
import { Income } from "@/models/Income";

type Ctx = { params: Promise<{ id: string }> };

/** Paginated, filtered list of money received, with totals of the whole filtered set. */
export const GET = handler(async (req: Request, { params }: Ctx) => {
  const { id } = await params;
  const { project } = await requireMember(id);
  const f = incomeFilterSchema.parse(Object.fromEntries(new URL(req.url).searchParams));
  const query = await buildIncomeQuery(project._id, f);
  const [items, totals] = await Promise.all([
    Income.find(query).sort({ date: -1, createdAt: -1 }).skip((f.page - 1) * f.limit).limit(f.limit).lean(),
    Income.aggregate([
      { $match: query },
      {
        $group: {
          _id: null,
          received: { $sum: { $cond: [{ $eq: ["$status", "received"] }, "$amount", 0] } },
          pending: { $sum: { $cond: [{ $eq: ["$status", "pending"] }, "$amount", 0] } },
          count: { $sum: 1 },
        },
      },
    ]),
  ]);
  const t = totals[0] ?? { received: 0, pending: 0, count: 0 };
  return json({
    items: items.map((i) => ({ ...i, _id: String(i._id) })),
    total: { received: t.received, pending: t.pending, count: t.count },
    page: f.page,
    pages: Math.max(1, Math.ceil(t.count / f.limit)),
  });
});

export const POST = handler(async (req: Request, { params }: Ctx) => {
  const { id } = await params;
  const { project, user } = await requireMember(id, "createIncome");
  limitWrites(user.id);
  const data = incomeCreateSchema.parse(await readJson(req));
  const { income, created } = await createIncome(project, user.id, data);
  return json({ ...income.toObject(), _id: String(income._id) }, { status: created ? 201 : 200 });
});
