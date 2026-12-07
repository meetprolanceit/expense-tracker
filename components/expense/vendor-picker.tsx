"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Plus, Store, X } from "lucide-react";
import { toast } from "sonner";
import { Input, cn } from "@/components/ui";
import { api } from "@/lib/client/api";
import { useVendors } from "@/lib/client/hooks";
import type { Vendor } from "@/lib/client/types";

/** Autocomplete over the project's vendors, with "Add <name>" quick-create. */
export function VendorPicker({
  projectId,
  value,
  onChange,
  canCreate,
}: {
  projectId: string;
  value: string | null | undefined;
  onChange: (id: string | null) => void;
  canCreate: boolean;
}) {
  const qc = useQueryClient();
  const { data: vendors = [] } = useVendors(projectId);
  const selected = vendors.find((v) => v._id === value);
  const [text, setText] = useState("");
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const close = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false);
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  const matches = useMemo(() => {
    const t = text.trim().toLowerCase();
    return (t ? vendors.filter((v) => v.name.toLowerCase().includes(t)) : vendors).slice(0, 8);
  }, [text, vendors]);
  const exact = vendors.some((v) => v.name.toLowerCase() === text.trim().toLowerCase());

  const create = useMutation({
    mutationFn: (name: string) => api<Vendor>(`/api/projects/${projectId}/vendors`, { method: "POST", json: { name } }),
    onSuccess: (v) => {
      qc.setQueryData<Vendor[]>(["vendors", projectId], (old) => [...(old ?? []), v]);
      onChange(v._id);
      setText("");
      setOpen(false);
      toast.success(`Vendor "${v.name}" added`);
    },
    onError: (e) => toast.error(e.message),
  });

  if (selected) {
    return (
      <div className="flex h-11 items-center justify-between rounded-xl border bg-card px-3">
        <span className="inline-flex items-center gap-2">
          <Store className="h-4 w-4 text-muted-foreground" /> {selected.name}
        </span>
        <button type="button" onClick={() => onChange(null)} aria-label="Clear vendor" className="rounded-full p-1 hover:bg-muted">
          <X className="h-4 w-4" />
        </button>
      </div>
    );
  }

  return (
    <div className="relative" ref={ref}>
      <Input
        value={text}
        placeholder="Search or add vendor"
        onChange={(e) => {
          setText(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        aria-autocomplete="list"
      />
      {open && (matches.length > 0 || (canCreate && text.trim() && !exact)) && (
        <div className="absolute left-0 right-0 top-full z-30 mt-1 max-h-64 overflow-y-auto rounded-2xl border bg-card p-1 shadow-lg" role="listbox">
          {matches.map((v) => (
            <button
              type="button"
              key={v._id}
              role="option"
              aria-selected={false}
              onClick={() => {
                onChange(v._id);
                setOpen(false);
              }}
              className="block w-full rounded-xl px-3 py-2.5 text-left hover:bg-muted"
            >
              {v.name}
            </button>
          ))}
          {canCreate && text.trim() && !exact && (
            <button
              type="button"
              disabled={create.isPending}
              onClick={() => create.mutate(text.trim())}
              className={cn("flex w-full items-center gap-2 rounded-xl px-3 py-2.5 text-left font-medium text-primary hover:bg-muted")}
            >
              <Plus className="h-4 w-4" /> Add &quot;{text.trim()}&quot;
            </button>
          )}
        </div>
      )}
    </div>
  );
}
