"use client";

import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import { api } from "./api";
import type { FundSource, ProjectBundle, Vendor } from "./types";
import { can, canModifyExpense, type ProjectAction } from "@/lib/permissions";

export function useProject(projectId: string) {
  const q = useQuery({
    queryKey: ["project", projectId],
    queryFn: () => api<ProjectBundle>(`/api/projects/${projectId}`),
  });
  const helpers = useMemo(() => {
    const d = q.data;
    return {
      can: (action: ProjectAction) => can(d?.role, action),
      canModify: (e: { createdBy: unknown }) => (d ? canModifyExpense(d.role, d.me, e) : false),
      categoryById: new Map((d?.categories ?? []).map((c) => [c._id, c])),
      memberById: new Map((d?.members ?? []).map((m) => [m.userId, m])),
    };
  }, [q.data]);
  return { ...q, ...helpers };
}

export function useVendors(projectId: string) {
  return useQuery({
    queryKey: ["vendors", projectId],
    queryFn: () => api<Vendor[]>(`/api/projects/${projectId}/vendors`),
  });
}

export function useSources(projectId: string) {
  return useQuery({
    queryKey: ["sources", projectId],
    queryFn: () => api<FundSource[]>(`/api/projects/${projectId}/sources`),
  });
}
