import { Types } from "mongoose";
import { handler, json, limitWrites, readJson, requireUser } from "@/lib/api";
import { logActivity } from "@/lib/activity";
import { projectCreateSchema } from "@/lib/validations/project";
import { serializeProject, uniqueInviteCode } from "@/lib/services/projects";
import { Project } from "@/models/Project";
import { Expense } from "@/models/Expense";

/** List my projects, with total spent for each card. */
export const GET = handler(async () => {
  const user = await requireUser();
  const projects = await Project.find({ "members.userId": user.id }).sort({ updatedAt: -1 });
  const ids = projects.map((p) => p._id);
  const totals = await Expense.aggregate([
    { $match: { projectId: { $in: ids }, isDeleted: false } },
    { $group: { _id: "$projectId", amount: { $sum: "$amount" }, count: { $sum: 1 } } },
  ]);
  const totalMap = new Map(totals.map((t) => [String(t._id), t]));
  return json(
    projects.map((p) => ({
      ...serializeProject(p),
      role: p.members.find((m) => String(m.userId) === user.id)?.role,
      memberCount: p.members.length,
      spent: totalMap.get(String(p._id))?.amount ?? 0,
      expenseCount: totalMap.get(String(p._id))?.count ?? 0,
    })),
  );
});

export const POST = handler(async (req: Request) => {
  const user = await requireUser();
  limitWrites(user.id, "project", 20);
  const data = projectCreateSchema.parse(await readJson(req));
  const project = await Project.create({
    ...data,
    ownerId: user.id,
    members: [{ userId: new Types.ObjectId(user.id), role: "owner", joinedAt: new Date() }],
    inviteCode: await uniqueInviteCode(),
  });
  await logActivity({ projectId: project._id, userId: user.id, action: "created", entity: "project", entityId: project._id, meta: { label: project.name } });
  return json(serializeProject(project), { status: 201 });
});
