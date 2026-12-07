import { handler, json, limitWrites, readJson, requireMember } from "@/lib/api";
import { inviteSchema } from "@/lib/validations/project";
import { newToken, uniqueInviteCode } from "@/lib/services/projects";
import { Invite } from "@/models/Invite";

type Ctx = { params: Promise<{ id: string }> };

const appUrl = (req: Request) => process.env.NEXT_PUBLIC_APP_URL || new URL(req.url).origin;

/** Pending (not accepted, not expired) invites. */
export const GET = handler(async (req: Request, { params }: Ctx) => {
  const { id } = await params;
  const { project } = await requireMember(id, "manageMembers");
  const invites = await Invite.find({ projectId: project._id, acceptedAt: null, expiresAt: { $gt: new Date() } })
    .sort({ expiresAt: -1 })
    .lean();
  return json(
    invites.map((i) => ({
      _id: String(i._id),
      email: i.email ?? "",
      role: i.role,
      expiresAt: i.expiresAt,
      link: `${appUrl(req)}/invite/${i.token}`,
    })),
  );
});

/**
 * Creates an invite link for a role. No email service is configured, so the owner shares the
 * returned link (WhatsApp, SMS, email). The email, when given, restricts who can accept it.
 */
export const POST = handler(async (req: Request, { params }: Ctx) => {
  const { id } = await params;
  const { project, user } = await requireMember(id, "manageMembers");
  limitWrites(user.id, "invite", 30);
  const data = inviteSchema.parse(await readJson(req));
  const invite = await Invite.create({
    projectId: project._id,
    email: data.email,
    role: data.role,
    token: newToken(),
    invitedBy: user.id,
    expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60_000),
  });
  return json({ link: `${appUrl(req)}/invite/${invite.token}`, expiresAt: invite.expiresAt }, { status: 201 });
});

/** Regenerates the project's share code, which invalidates the old one. */
export const PUT = handler(async (_req: Request, { params }: Ctx) => {
  const { id } = await params;
  const { project } = await requireMember(id, "manageMembers");
  project.inviteCode = await uniqueInviteCode();
  await project.save();
  return json({ inviteCode: project.inviteCode });
});
