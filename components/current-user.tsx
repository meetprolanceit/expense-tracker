"use client";

import { createContext, useContext, type ReactNode } from "react";

export type CurrentUser = { id: string; name: string; email: string; image?: string | null };

const Ctx = createContext<CurrentUser | null>(null);

export function CurrentUserProvider({ user, children }: { user: CurrentUser; children: ReactNode }) {
  return <Ctx.Provider value={user}>{children}</Ctx.Provider>;
}

export function useCurrentUser() {
  const u = useContext(Ctx);
  if (!u) throw new Error("useCurrentUser must be used inside the app layout");
  return u;
}
