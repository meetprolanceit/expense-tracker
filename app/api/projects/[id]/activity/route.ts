import { handler, json, requireMember } from "@/lib/api";
import { ActivityLog } from "@/models/ActivityLog";
import { User } from "@/models/User";

type Ctx = { params: Promise<{ id: string }> };

export const GET = handler(async (req: Request, { params }: Ctx) => {
  const { id } = await params;
  const { project } = await requireMember(id);
  const limit = Math.min(Number(new URL(req.url).searchParams.get("limit")) || 30, 200);
  const logs = await ActivityLog.find({ projectId: project._id }).sort({ createdAt: -1 }).limit(limit).lean();
  const users = await User.find({ _id: { $in: logs.map((l) => l.userId) } }).select("name").lean();
  const names = new Map(users.map((u) => [String(u._id), u.name]));
  return json(
    logs.map((l) => ({
      _id: String(l._id),
      action: l.action,
      entity: l.entity,
      entityId: l.entityId ? String(l.entityId) : null,
      userName: names.get(String(l.userId)) ?? "Someone",
      meta: l.meta,
      createdAt: l.createdAt,
    })),
  );
});
