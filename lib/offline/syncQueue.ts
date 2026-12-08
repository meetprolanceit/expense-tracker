import { getDB, type PendingExpense } from "./idb";

const EVENT = "pending-expenses-changed";

function notify() {
  if (typeof window !== "undefined") window.dispatchEvent(new Event(EVENT));
}

export function onPendingChange(cb: () => void) {
  window.addEventListener(EVENT, cb);
  return () => window.removeEventListener(EVENT, cb);
}

/** Saves an expense on the device; it is uploaded by syncAll() when the connection returns. */
export async function enqueueExpense(projectId: string, payload: Record<string, unknown> & { clientId: string }) {
  await enqueue("expense", projectId, payload);
}

/** Saves a money-received entry on the device, synced the same way as expenses. */
export async function enqueueIncome(projectId: string, payload: Record<string, unknown> & { clientId: string }) {
  await enqueue("income", projectId, payload);
}

async function enqueue(kind: "expense" | "income", projectId: string, payload: Record<string, unknown> & { clientId: string }) {
  const db = await getDB();
  await db.put("pending-expenses", {
    clientId: payload.clientId,
    projectId,
    kind,
    payload,
    createdAt: Date.now(),
    attempts: 0,
  });
  notify();
}

export async function listPending(projectId?: string): Promise<PendingExpense[]> {
  try {
    const db = await getDB();
    const items = projectId
      ? await db.getAllFromIndex("pending-expenses", "byProject", projectId)
      : await db.getAll("pending-expenses");
    return items.sort((a, b) => b.createdAt - a.createdAt);
  } catch {
    return [];
  }
}

export async function discardPending(clientId: string) {
  const db = await getDB();
  await db.delete("pending-expenses", clientId);
  notify();
}

let running: Promise<SyncResult> | null = null;
export type SyncResult = { synced: number; failed: number; projects: string[] };

/**
 * Uploads every queued expense, one batch per project. Items the server accepted (created or
 * already existed) are removed; rejected items stay with their error so the user can fix or discard.
 * Only one sync runs at a time.
 */
export function syncAll(): Promise<SyncResult> {
  running ??= doSync().finally(() => (running = null));
  return running;
}

async function doSync(): Promise<SyncResult> {
  const result: SyncResult = { synced: 0, failed: 0, projects: [] };
  if (typeof navigator !== "undefined" && !navigator.onLine) return result;
  const all = (await listPending()).filter((p) => !p.rejected);
  if (!all.length) return result;

  const db = await getDB();
  // One batch per project and kind: expenses and income go to different endpoints.
  const groups = new Map<string, PendingExpense[]>();
  for (const p of all) {
    const key = `${p.projectId}|${p.kind ?? "expense"}`;
    groups.set(key, [...(groups.get(key) ?? []), p]);
  }

  for (const [key, items] of groups) {
    const [projectId, kind] = key.split("|");
    const endpoint = kind === "income" ? "income" : "expenses";
    for (let i = 0; i < items.length; i += 100) {
      const batch = items.slice(i, i + 100);
      let res: Response;
      try {
        res = await fetch(`/api/projects/${projectId}/${endpoint}/sync`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ expenses: batch.map((b) => b.payload) }),
        });
      } catch {
        notify();
        return result; // still offline: try again later
      }
      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as { error?: string };
        // 401/403/404: not logged in or no access. Keep the items and show the reason.
        for (const b of batch) {
          await db.put("pending-expenses", { ...b, attempts: b.attempts + 1, lastError: err.error ?? `HTTP ${res.status}`, rejected: res.status === 403 || res.status === 404 });
        }
        result.failed += batch.length;
        continue;
      }
      const { results } = (await res.json()) as {
        results: { clientId: string; status: "created" | "exists" | "invalid" | "error"; error?: string }[];
      };
      for (const r of results) {
        const item = batch.find((b) => b.clientId === r.clientId);
        if (!item) continue;
        if (r.status === "created" || r.status === "exists") {
          await db.delete("pending-expenses", r.clientId);
          result.synced++;
        } else {
          await db.put("pending-expenses", { ...item, attempts: item.attempts + 1, lastError: r.error, rejected: r.status === "invalid" });
          result.failed++;
        }
      }
      if (!result.projects.includes(projectId)) result.projects.push(projectId);
    }
  }
  notify();
  return result;
}
