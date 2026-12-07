import { randomBytes } from "crypto";
import type { HydratedDocument } from "mongoose";
import { Project, type ProjectDoc } from "@/models/Project";
import { User } from "@/models/User";
import type { Role } from "@/lib/constants";

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no 0/O/1/I, easy to read aloud

export function newInviteCode(length = 8) {
  const bytes = randomBytes(length);
  return Array.from(bytes, (b) => ALPHABET[b % ALPHABET.length]).join("");
}

export function newToken() {
  return randomBytes(24).toString("base64url");
}

export async function uniqueInviteCode() {
  for (let i = 0; i < 5; i++) {
    const code = newInviteCode();
    if (!(await Project.exists({ inviteCode: code }))) return code;
  }
  throw new Error("Could not generate invite code");
}

/** Members with their names, for the settings page and "paid by" pickers. */
export async function membersWithUsers(project: HydratedDocument<ProjectDoc>) {
  const users = await User.find({ _id: { $in: project.members.map((m) => m.userId) } })
    .select("name email image")
    .lean();
  const map = new Map(users.map((u) => [String(u._id), u]));
  return project.members.map((m) => {
    const u = map.get(String(m.userId));
    return {
      userId: String(m.userId),
      role: m.role as Role,
      joinedAt: m.joinedAt,
      name: u?.name ?? "Unknown",
      email: u?.email ?? "",
      image: u?.image ?? null,
    };
  });
}

/** Adds a user to a project if not already a member. Returns true when added. */
export async function addMember(project: HydratedDocument<ProjectDoc>, userId: string, role: Role) {
  if (project.members.some((m) => String(m.userId) === userId)) return false;
  project.members.push({ userId, role, joinedAt: new Date() } as never);
  await project.save();
  return true;
}

export function serializeProject(p: HydratedDocument<ProjectDoc>) {
  return {
    _id: String(p._id),
    name: p.name,
    location: p.location ?? "",
    startDate: p.startDate ?? null,
    currency: p.currency ?? "INR",
    totalBudget: p.totalBudget ?? 0,
    ownerId: String(p.ownerId),
    inviteCode: p.inviteCode,
    categoryBudgets: (p.categoryBudgets ?? []).map((b) => ({ categoryId: String(b.categoryId), amount: b.amount ?? 0 })),
    phaseBudgets: (p.phaseBudgets ?? []).map((b) => ({ phase: b.phase ?? "", amount: b.amount ?? 0 })),
    createdAt: p.createdAt,
  };
}
