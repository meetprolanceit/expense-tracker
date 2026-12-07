"use client";

import { useRef, useState } from "react";
import { Camera, FileText, ImagePlus, X } from "lucide-react";
import { toast } from "sonner";
import { Button, Spinner } from "@/components/ui";
import { uploadReceipt } from "@/lib/client/upload";
import type { Attachment } from "@/lib/client/types";
import { useSync } from "@/components/sync-manager";

const isPdf = (a: Attachment) => a.type === "application/pdf" || a.url.toLowerCase().endsWith(".pdf");

export function ReceiptThumb({ a, onRemove }: { a: Attachment; onRemove?: () => void }) {
  return (
    <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-xl border bg-muted">
      <a href={a.url} target="_blank" rel="noreferrer" className="block h-full w-full">
        {isPdf(a) ? (
          <div className="flex h-full flex-col items-center justify-center gap-1 text-xs text-muted-foreground">
            <FileText className="h-6 w-6" /> PDF
          </div>
        ) : (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={a.url} alt={a.name ?? "Receipt"} className="h-full w-full object-cover" loading="lazy" />
        )}
      </a>
      {onRemove && (
        <button type="button" onClick={onRemove} className="absolute right-1 top-1 rounded-full bg-black/60 p-0.5 text-white" aria-label="Remove attachment">
          <X className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  );
}

/** Camera capture + gallery/file picker. Uploads need a connection; the rest of the form works offline. */
export function ReceiptUploader({
  projectId,
  value,
  onChange,
}: {
  projectId: string;
  value: Attachment[];
  onChange: (v: Attachment[]) => void;
}) {
  const cameraRef = useRef<HTMLInputElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(0);
  const { online } = useSync();

  async function handle(files: FileList | null) {
    if (!files?.length) return;
    const list = Array.from(files).slice(0, 10 - value.length);
    setUploading((n) => n + list.length);
    const added: Attachment[] = [];
    for (const f of list) {
      try {
        added.push(await uploadReceipt(projectId, f));
      } catch (e) {
        toast.error(`${f.name}: ${(e as Error).message}`);
      } finally {
        setUploading((n) => n - 1);
      }
    }
    if (added.length) onChange([...value, ...added]);
  }

  return (
    <div>
      <div className="flex flex-wrap gap-2">
        {value.map((a, i) => (
          <ReceiptThumb key={a.url} a={a} onRemove={() => onChange(value.filter((_, j) => j !== i))} />
        ))}
        {uploading > 0 && (
          <div className="flex h-20 w-20 items-center justify-center rounded-xl border border-dashed">
            <Spinner />
          </div>
        )}
      </div>
      <div className="mt-2 flex gap-2">
        <Button type="button" variant="outline" size="sm" disabled={!online || value.length >= 10} onClick={() => cameraRef.current?.click()}>
          <Camera className="h-4 w-4" /> Camera
        </Button>
        <Button type="button" variant="outline" size="sm" disabled={!online || value.length >= 10} onClick={() => fileRef.current?.click()}>
          <ImagePlus className="h-4 w-4" /> Gallery / PDF
        </Button>
      </div>
      {!online && <p className="mt-1 text-xs text-muted-foreground">Receipts can be attached when you are back online.</p>}
      <input ref={cameraRef} type="file" accept="image/*" capture="environment" hidden onChange={(e) => (handle(e.target.files), (e.target.value = ""))} />
      <input ref={fileRef} type="file" accept="image/*,application/pdf" multiple hidden onChange={(e) => (handle(e.target.files), (e.target.value = ""))} />
    </div>
  );
}
