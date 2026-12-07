import { fail, handler, json, requireUser } from "@/lib/api";
import { logActivity } from "@/lib/activity";
import { addMember } from "@/lib/services/projects";
import { Invite } from "@/models/Invite";
import { Project } from "@/models/Project";
import type { Role } from "@/lib/constants";

type Ctx = { params: Promise<{ token: string }> };

export const POST = handler(async (_req: Request, { params }: Ctx) => {
  const { token } = await params;
  const user = await requireUser();
  const invite = await Invite.findOne({ token });
  if (!invite) fail(404, "This invite link is not valid");
  if (invite!.acceptedAt) fail(410, "This invite has already been used");
  if (invite!.expiresAt < new Date()) fail(410, "This invite has expired. Ask for a new link.");
  if (invite!.email && invite!.email !== user.email.toLowerCase()) {
    fail(403, `This invite is for ${invite!.email}. Log in with that account to accept it.`);
  }
  const project = await Project.findById(invite!.projectId);
  if (!project) fail(404, "This project no longer exists");

  const added = await addMember(project!, user.id, invite!.role as Role);
  invite!.acceptedAt = new Date();
  invite!.set("acceptedBy", user.id);
  await invite!.save();
  if (added) {
    await logActivity({ projectId: project!._id, userId: user.id, action: "joined", entity: "member", entityId: user.id, meta: { role: invite!.role } });
  }
  return json({ projectId: String(project!._id) });
});
