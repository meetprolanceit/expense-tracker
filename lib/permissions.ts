import type { Role } from "./constants";

/**
 * Pure role rules, shared by API routes (enforcement) and the UI (hiding buttons).
 * The UI checks are cosmetic; every API route enforces these on the server.
 */

export type ProjectAction =
  | "view"
  | "createExpense"
  | "createIncome"
  | "manageVendors"
  | "deleteVendor"
  | "manageSources" // people & loans that money is received from
  | "deleteSource"
  | "manageProject" // budget, categories, project details
  | "manageMembers"
  | "deleteProject";

const RULES: Record<ProjectAction, Role[]> = {
  view: ["owner", "editor", "viewer"],
  createExpense: ["owner", "editor"],
  createIncome: ["owner", "editor"],
  manageSources: ["owner", "editor"],
  deleteSource: ["owner"],
  manageVendors: ["owner", "editor"],
  deleteVendor: ["owner"],
  manageProject: ["owner"],
  manageMembers: ["owner"],
  deleteProject: ["owner"],
};

export function can(role: Role | null | undefined, action: ProjectAction): boolean {
  if (!role) return false;
  return RULES[action].includes(role);
}

/** Owners may edit or delete any expense or income entry; editors only the ones they created; viewers none. */
export function canModifyExpense(
  role: Role | null | undefined,
  userId: string,
  expense: { createdBy: unknown },
): boolean {
  if (role === "owner") return true;
  if (role === "editor") return String(expense.createdBy) === String(userId);
  return false;
}

export type Member = { userId: unknown; role: Role };

/** Finds the caller's role in a project's member list, or null if not a member. */
export function roleOf(members: Member[], userId: string): Role | null {
  const m = members.find((x) => String(x.userId) === String(userId));
  return m ? m.role : null;
}
