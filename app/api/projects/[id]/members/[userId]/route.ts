import { fail, handler, json, readJson, requireMember } from "@/lib/api";
import { logActivity } from "@/lib/activity";
import { memberUpdateSchema } from "@/lib/validations/project";

type Ctx = { params: Promise<{ id: string; userId: string }> };

/** Change a member's role (owner only). At least one owner must remain. */
export const PATCH = handler(async (req: Request, { params }: Ctx) => {
  const { id, userId } = await params;
  const { project, user } = await requireMember(id, "manageMembers");
  const { role } = memberUpdateSchema.parse(await readJson(req));
  const member = project.members.find((m) => String(m.userId) === userId);
  if (!member) fail(404, "Member not found");
  const owners = project.members.filter((m) => m.role === "owner");
  if (member!.role === "owner" && role !== "owner" && owners.length === 1) {
    fail(400, "A project needs at least one owner");
  }
  member!.role = role;
  await project.save();
  await logActivity({ projectId: project._id, userId: user.id, action: "role_changed", entity: "member", entityId: member!.userId, meta: { role } });
  return json({ ok: true });
});

/** Remove a member (owner), or leave the project yourself (any member). */
export const DELETE = handler(async (_req: Request, { params }: Ctx) => {
  const { id, userId } = await params;
  const { project, user, role } = await requireMember(id);
  const self = userId === user.id;
  if (!self && role !== "owner") fail(403, "Only an owner can remove members");
  const member = project.members.find((m) => String(m.userId) === userId);
  if (!member) fail(404, "Member not found");
  if (member!.role === "owner" && project.members.filter((m) => m.role === "owner").length === 1) {
    fail(400, "The last owner cannot leave. Make someone else an owner first, or delete the project.");
  }
  project.members.pull({ userId: member!.userId });
  await project.save();
  await logActivity({ projectId: project._id, userId: user.id, action: self ? "left" : "removed", entity: "member", entityId: member!.userId });
  return json({ ok: true });
});
