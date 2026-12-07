import { fail, handler, json, requireUser } from "@/lib/api";
import { Invite } from "@/models/Invite";
import { Project } from "@/models/Project";
import { User } from "@/models/User";

type Ctx = { params: Promise<{ token: string }> };

/** Invite details shown before accepting. Requires login, and reveals only the project name. */
export const GET = handler(async (_req: Request, { params }: Ctx) => {
  const { token } = await params;
  const user = await requireUser();
  const invite = await Invite.findOne({ token }).lean();
  if (!invite) fail(404, "This invite link is not valid");
  const project = await Project.findById(invite!.projectId).select("name members").lean();
  if (!project) fail(404, "This project no longer exists");
  const inviter = invite!.invitedBy ? await User.findById(invite!.invitedBy).select("name").lean() : null;
  return json({
    projectId: String(project!._id),
    projectName: project!.name,
    role: invite!.role,
    invitedBy: inviter?.name ?? null,
    expired: invite!.expiresAt < new Date(),
    accepted: Boolean(invite!.acceptedAt),
    alreadyMember: project!.members.some((m) => String(m.userId) === user.id),
    emailMismatch: Boolean(invite!.email && invite!.email !== user.email.toLowerCase()),
  });
});
