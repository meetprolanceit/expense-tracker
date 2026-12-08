"use client";

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { listPending, onPendingChange, syncAll } from "@/lib/offline/syncQueue";
import type { PendingExpense } from "@/lib/offline/idb";

type SyncState = { pending: PendingExpense[]; online: boolean; syncing: boolean; syncNow: () => Promise<void> };
const SyncContext = createContext<SyncState>({ pending: [], online: true, syncing: false, syncNow: async () => {} });

export const useSync = () => useContext(SyncContext);

/** Watches the connection and uploads offline expenses whenever it can. */
export function SyncManager({ children }: { children: ReactNode }) {
  const qc = useQueryClient();
  const [pending, setPending] = useState<PendingExpense[]>([]);
  const [online, setOnline] = useState(true);
  const [syncing, setSyncing] = useState(false);

  const refresh = useCallback(async () => setPending(await listPending()), []);

  const syncNow = useCallback(async () => {
    if (!navigator.onLine) return;
    setSyncing(true);
    try {
      const r = await syncAll();
      if (r.synced) {
        toast.success(`${r.synced} offline entr${r.synced > 1 ? "ies" : "y"} synced`);
        for (const p of r.projects) {
          qc.invalidateQueries({ queryKey: ["expenses", p] });
          qc.invalidateQueries({ queryKey: ["stats", p] });
          qc.invalidateQueries({ queryKey: ["vendors", p] });
          qc.invalidateQueries({ queryKey: ["income", p] });
          qc.invalidateQueries({ queryKey: ["sources", p] });
          qc.invalidateQueries({ queryKey: ["income-stats", p] });
        }
        qc.invalidateQueries({ queryKey: ["projects"] });
      }
      if (r.failed) toast.error(`${r.failed} offline expense${r.failed > 1 ? "s" : ""} could not sync. Open Expenses to review.`);
    } finally {
      setSyncing(false);
      refresh();
    }
  }, [qc, refresh]);

  useEffect(() => {
    setOnline(navigator.onLine);
    refresh();
    syncNow();
    const goOnline = () => {
      setOnline(true);
      syncNow();
    };
    const goOffline = () => setOnline(false);
    const onVisible = () => document.visibilityState === "visible" && syncNow();
    window.addEventListener("online", goOnline);
    window.addEventListener("offline", goOffline);
    document.addEventListener("visibilitychange", onVisible);
    const off = onPendingChange(refresh);
    const timer = setInterval(syncNow, 60_000);
    return () => {
      window.removeEventListener("online", goOnline);
      window.removeEventListener("offline", goOffline);
      document.removeEventListener("visibilitychange", onVisible);
      off();
      clearInterval(timer);
    };
  }, [refresh, syncNow]);

  return <SyncContext.Provider value={{ pending, online, syncing, syncNow }}>{children}</SyncContext.Provider>;
}
