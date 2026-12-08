import { isValidObjectId, Types } from "mongoose";
import { fail, handler, json, limitWrites, readJson, requireMember } from "@/lib/api";
import { logActivity } from "@/lib/activity";
import { sourceUpdateSchema } from "@/lib/validations/income";
import { FundSource } from "@/models/FundSource";
import { Income } from "@/models/Income";

type Ctx = { params: Promise<{ id: string; sid: string }> };

async function load(projectId: Types.ObjectId, sid: string) {
  if (!isValidObjectId(sid)) fail(404, "Source not found");
  const s = await FundSource.findOne({ _id: sid, projectId, isDeleted: false });
  if (!s) fail(404, "Source not found");
  return s!;
}

/** A person or loan with every payment received from them. */
export const GET = handler(async (_req: Request, { params }: Ctx) => {
  const { id, sid } = await params;
  const { project } = await requireMember(id);
  const source = await load(project._id, sid);
  const entries = await Income.find({ projectId: project._id, sourceId: source._id, isDeleted: false }).sort({ date: -1 }).lean();
  const received = entries.filter((e) => e.status === "received").reduce((a, e) => a + e.amount, 0);
  const pending = entries.filter((e) => e.status === "pending").reduce((a, e) => a + e.amount, 0);
  return json({
    source: { ...source.toObject(), _id: String(source._id) },
    received,
    pending,
    entries: entries.map((e) => ({ ...e, _id: String(e._id) })),
  });
});

export const PATCH = handler(async (req: Request, { params }: Ctx) => {
  const { id, sid } = await params;
  const { project, user } = await requireMember(id, "manageSources");
  limitWrites(user.id);
  const source = await load(project._id, sid);
  source.set(sourceUpdateSchema.parse(await readJson(req)));
  await source.save();
  return json({ ...source.toObject(), _id: String(source._id) });
});

/** Soft delete; past entries keep their link so totals stay correct. */
export const DELETE = handler(async (_req: Request, { params }: Ctx) => {
  const { id, sid } = await params;
  const { project, user } = await requireMember(id, "deleteSource");
  const source = await load(project._id, sid);
  source.isDeleted = true;
  await source.save();
  await logActivity({ projectId: project._id, userId: user.id, action: "deleted", entity: "source", entityId: source._id, meta: { label: source.name } });
  return json({ ok: true });
});
