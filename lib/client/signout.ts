"use client";

import { signOut } from "next-auth/react";
import { getDB } from "@/lib/offline/idb";

/**
 * Logs out and removes this account's data from the device: cached API responses and any
 * unsynced offline expenses, so the next person on a shared phone sees nothing.
 */
export async function signOutAndClear() {
  try {
    if ("caches" in window) await caches.delete("api-data");
    const db = await getDB();
    await db.clear("pending-expenses");
  } catch {
    // best effort
  }
  await signOut({ callbackUrl: "/login" });
}
