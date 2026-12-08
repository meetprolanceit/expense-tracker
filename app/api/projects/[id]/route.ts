import { handler, json, limitWrites, readJson, requireMember } from "@/lib/api";
import { logActivity } from "@/lib/activity";
import { projectUpdateSchema } from "@/lib/validations/project";
import { membersWithUsers, serializeProject } from "@/lib/services/projects";
import { categoriesForProject } from "@/lib/services/categories";
import { Project } from "@/models/Project";
import { Expense } from "@/models/Expense";
import { Vendor } from "@/models/Vendor";
import { Category } from "@/models/Category";
import { Invite } from "@/models/Invite";
import { ActivityLog } from "@/models/ActivityLog";
import { Income } from "@/models/Income";
import { FundSource } from "@/models/FundSource";

type Ctx = { params: Promise<{ id: string }> };

/** Everything a project page needs at once: details, my role, members and categories. */
export const GET = handler(async (_req: Request, { params }: Ctx) => {
  const { id } = await params;
  const { project, role, user } = await requireMember(id);
  const [members, categories] = await Promise.all([membersWithUsers(project), categoriesForProject(project._id)]);
  return json({
    project: serializeProject(project),
    role,
    me: user.id,
    members,
    categories: categories.map((c) => ({
      _id: String(c._id),
      name: c.name,
      color: c.color,
      icon: c.icon,
      isDefault: c.isDefault,
    })),
  });
});

export const PATCH = handler(async (req: Request, { params }: Ctx) => {
  const { id } = await params;
  const { project, user } = await requireMember(id, "manageProject");
  limitWrites(user.id);
  const data = projectUpdateSchema.parse(await readJson(req));
  // Only keep non-zero budgets so the lists stay small.
  if (data.categoryBudgets) data.categoryBudgets = data.categoryBudgets.filter((b) => b.amount > 0);
  if (data.phaseBudgets) data.phaseBudgets = data.phaseBudgets.filter((b) => b.amount > 0);
  project.set(data);
  await project.save();
  await logActivity({ projectId: project._id, userId: user.id, action: "updated", entity: "project", entityId: project._id, meta: { label: project.name, fields: Object.keys(data) } });
  return json(serializeProject(project));
});

export const DELETE = handler(async (_req: Request, { params }: Ctx) => {
  const { id } = await params;
  const { project } = await requireMember(id, "deleteProject");
  const pid = project._id;
  await Promise.all([
    Expense.deleteMany({ projectId: pid }),
    Vendor.deleteMany({ projectId: pid }),
    Category.deleteMany({ projectId: pid }),
    Invite.deleteMany({ projectId: pid }),
    ActivityLog.deleteMany({ projectId: pid }),
    Income.deleteMany({ projectId: pid }),
    FundSource.deleteMany({ projectId: pid }),
  ]);
  await Project.deleteOne({ _id: pid });
  return json({ ok: true });
});
