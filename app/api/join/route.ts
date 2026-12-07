import { z } from "zod";
import { fail, handler, json, limitWrites, readJson, requireUser } from "@/lib/api";
import { logActivity } from "@/lib/activity";
import { addMember } from "@/lib/services/projects";
import { Project } from "@/models/Project";

/** Join a project with its share code. Joins as Viewer; the owner can promote you to Editor. */
export const POST = handler(async (req: Request) => {
  const user = await requireUser();
  limitWrites(user.id, "join", 10);
  const { code } = z.object({ code: z.string().trim().toUpperCase().min(4).max(20) }).parse(await readJson(req));
  const project = await Project.findOne({ inviteCode: code });
  if (!project) fail(404, "No project found with that code");
  const added = await addMember(project!, user.id, "viewer");
  if (added) {
    await logActivity({ projectId: project!._id, userId: user.id, action: "joined", entity: "member", entityId: user.id, meta: { role: "viewer", via: "code" } });
  }
  return json({ projectId: String(project!._id), added });
});
