import { fail, handler, json, limitWrites, readJson, requireMember } from "@/lib/api";
import { logActivity } from "@/lib/activity";
import { sourceCreateSchema } from "@/lib/validations/income";
import { FundSource } from "@/models/FundSource";
import { Income } from "@/models/Income";

type Ctx = { params: Promise<{ id: string }> };

/** People & loans money comes from, each with received / pending totals. */
export const GET = handler(async (_req: Request, { params }: Ctx) => {
  const { id } = await params;
  const { project } = await requireMember(id);
  const [sources, totals] = await Promise.all([
    FundSource.find({ projectId: project._id, isDeleted: false }).sort({ type: 1, name: 1 }).lean(),
    Income.aggregate([
      { $match: { projectId: project._id, isDeleted: false } },
      {
        $group: {
          _id: "$sourceId",
          received: { $sum: { $cond: [{ $eq: ["$status", "received"] }, "$amount", 0] } },
          pending: { $sum: { $cond: [{ $eq: ["$status", "pending"] }, "$amount", 0] } },
          count: { $sum: 1 },
          lastDate: { $max: "$date" },
        },
      },
    ]),
  ]);
  const map = new Map(totals.map((t) => [String(t._id), t]));
  return json(
    sources.map((s) => {
      const t = map.get(String(s._id));
      return { ...s, _id: String(s._id), received: t?.received ?? 0, pending: t?.pending ?? 0, count: t?.count ?? 0, lastDate: t?.lastDate ?? null };
    }),
  );
});

export const POST = handler(async (req: Request, { params }: Ctx) => {
  const { id } = await params;
  const { project, user } = await requireMember(id, "manageSources");
  limitWrites(user.id);
  const data = sourceCreateSchema.parse(await readJson(req));
  const dup = await FundSource.findOne({
    projectId: project._id,
    isDeleted: false,
    name: new RegExp(`^${data.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, "i"),
  });
  if (dup) fail(409, "A source with this name already exists");
  const source = await FundSource.create({ ...data, projectId: project._id });
  await logActivity({ projectId: project._id, userId: user.id, action: "created", entity: "source", entityId: source._id, meta: { label: source.name } });
  return json({ ...source.toObject(), _id: String(source._id), received: 0, pending: 0, count: 0 }, { status: 201 });
});
