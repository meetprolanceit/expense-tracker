import { fail, handler, json, readJson, requireMember } from "@/lib/api";
import { categoryCreateSchema } from "@/lib/validations/project";
import { categoriesForProject } from "@/lib/services/categories";
import { Category } from "@/models/Category";
import { Expense } from "@/models/Expense";

type Ctx = { params: Promise<{ id: string }> };

export const GET = handler(async (_req: Request, { params }: Ctx) => {
  const { id } = await params;
  const { project } = await requireMember(id);
  const cats = await categoriesForProject(project._id);
  return json(cats.map((c) => ({ ...c, _id: String(c._id) })));
});

export const POST = handler(async (req: Request, { params }: Ctx) => {
  const { id } = await params;
  const { project } = await requireMember(id, "manageProject");
  const data = categoryCreateSchema.parse(await readJson(req));
  const all = await categoriesForProject(project._id);
  if (all.some((c) => c.name.toLowerCase() === data.name.toLowerCase())) fail(409, "That category already exists");
  const cat = await Category.create({ ...data, projectId: project._id, isDefault: false });
  return json({ ...cat.toObject(), _id: String(cat._id) }, { status: 201 });
});

/** Deletes a custom category, only when no expense uses it. ?categoryId=... */
export const DELETE = handler(async (req: Request, { params }: Ctx) => {
  const { id } = await params;
  const { project } = await requireMember(id, "manageProject");
  const categoryId = new URL(req.url).searchParams.get("categoryId");
  const cat = await Category.findOne({ _id: categoryId, projectId: project._id });
  if (!cat) fail(404, "Only custom categories can be deleted");
  if (await Expense.exists({ categoryId: cat!._id, isDeleted: false })) {
    fail(400, "This category is used by expenses. Move them to another category first.");
  }
  await cat!.deleteOne();
  return json({ ok: true });
});
