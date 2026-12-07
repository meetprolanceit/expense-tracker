import { ActivityLog } from "@/models/ActivityLog";

export async function logActivity(entry: {
  projectId: unknown;
  userId: string;
  action: string;
  entity: string;
  entityId?: unknown;
  meta?: Record<string, unknown>;
}) {
  try {
    await ActivityLog.create(entry as Record<string, unknown>);
  } catch (e) {
    // The log must never break the action it records.
    console.error("activity log failed", e);
  }
}
