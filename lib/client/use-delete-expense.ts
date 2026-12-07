"use client";

import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { api } from "./api";

/** Soft-deletes an expense and offers Undo in the toast. */
export function useDeleteExpense(projectId: string) {
  const qc = useQueryClient();
  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["expenses", projectId] });
    qc.invalidateQueries({ queryKey: ["stats", projectId] });
    qc.invalidateQueries({ queryKey: ["vendors", projectId] });
    qc.invalidateQueries({ queryKey: ["expense", projectId] });
  };
  return async (id: string, title: string, after?: () => void) => {
    if (!confirm(`Delete "${title}"?`)) return;
    try {
      await api(`/api/projects/${projectId}/expenses/${id}`, { method: "DELETE" });
      refresh();
      after?.();
      toast.success("Expense deleted", {
        action: {
          label: "Undo",
          onClick: async () => {
            try {
              await api(`/api/projects/${projectId}/expenses/${id}`, { method: "PUT" });
              refresh();
              toast.success("Expense restored");
            } catch (e) {
              toast.error((e as Error).message);
            }
          },
        },
      });
    } catch (e) {
      toast.error((e as Error).message);
    }
  };
}
