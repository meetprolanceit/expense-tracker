import { openDB, type DBSchema, type IDBPDatabase } from "idb";

export type PendingExpense = {
  clientId: string;
  projectId: string;
  /** What was saved offline. Missing on items queued by older versions, which were all expenses. */
  kind?: "expense" | "income";
  payload: Record<string, unknown>; // body for POST /expenses (amounts in paise)
  createdAt: number;
  attempts: number;
  lastError?: string;
  /** true when the server rejected it as invalid: it will not be retried automatically */
  rejected?: boolean;
};

interface OfflineDB extends DBSchema {
  "pending-expenses": {
    key: string;
    value: PendingExpense;
    indexes: { byProject: string };
  };
}

let dbPromise: Promise<IDBPDatabase<OfflineDB>> | null = null;

export function getDB() {
  if (typeof indexedDB === "undefined") throw new Error("IndexedDB is not available");
  dbPromise ??= openDB<OfflineDB>("house-expenses", 1, {
    upgrade(db) {
      const store = db.createObjectStore("pending-expenses", { keyPath: "clientId" });
      store.createIndex("byProject", "projectId");
    },
  });
  return dbPromise;
}
