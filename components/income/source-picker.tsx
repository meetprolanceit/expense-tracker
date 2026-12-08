"use client";

import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import { Button, Dialog, Select } from "@/components/ui";
import { SourceForm } from "./source-form";
import { api } from "@/lib/client/api";
import { useSources } from "@/lib/client/hooks";
import type { FundSource } from "@/lib/client/types";
import { SOURCE_TYPES, SOURCE_TYPE_LABELS } from "@/lib/constants";

/** Pick who the money came from, grouped by type, or add a new person / loan on the spot. */
export function SourcePicker({
  projectId,
  value,
  onChange,
  canCreate,
}: {
  projectId: string;
  value: string;
  onChange: (id: string) => void;
  canCreate: boolean;
}) {
  const qc = useQueryClient();
  const { data: sources = [] } = useSources(projectId);
  const [adding, setAdding] = useState(false);

  const create = useMutation({
    mutationFn: (body: unknown) => api<FundSource>(`/api/projects/${projectId}/sources`, { method: "POST", json: body }),
    onSuccess: (s) => {
      qc.setQueryData<FundSource[]>(["sources", projectId], (old) => [...(old ?? []), s]);
      onChange(s._id);
      setAdding(false);
      toast.success(`"${s.name}" added`);
    },
    onError: (e) => toast.error(e.message),
  });

  return (
    <>
      <div className="flex gap-2">
        <Select value={value} onChange={(e) => onChange(e.target.value)} aria-label="Received from">
          <option value="">Select person or loan…</option>
          {SOURCE_TYPES.map((t) => {
            const list = sources.filter((s) => s.type === t);
            return list.length ? (
              <optgroup key={t} label={SOURCE_TYPE_LABELS[t]}>
                {list.map((s) => (
                  <option key={s._id} value={s._id}>
                    {s.name}
                  </option>
                ))}
              </optgroup>
            ) : null;
          })}
        </Select>
        {canCreate && (
          <Button type="button" variant="outline" onClick={() => setAdding(true)} aria-label="Add person or loan" className="shrink-0">
            <Plus className="h-4 w-4" /> New
          </Button>
        )}
      </div>
      <Dialog open={adding} onClose={() => setAdding(false)} title="Add person or loan">
        <SourceForm onSubmit={(b) => create.mutate(b)} saving={create.isPending} />
      </Dialog>
    </>
  );
}
