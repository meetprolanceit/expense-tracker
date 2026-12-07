"use client";

import { api } from "./api";
import type { Attachment } from "./types";
import { ALLOWED_UPLOAD_TYPES, MAX_UPLOAD_BYTES } from "@/lib/constants";

/** Shrinks a photo to at most 1600px on the long side as JPEG. Returns the original if it cannot. */
export async function compressImage(file: File, maxSide = 1600, quality = 0.8): Promise<File> {
  if (!file.type.startsWith("image/") || file.size < 300_000) return file;
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", quality));
    if (!blob || blob.size >= file.size) return file;
    return new File([blob], file.name.replace(/\.\w+$/, "") + ".jpg", { type: "image/jpeg" });
  } catch {
    return file; // e.g. HEIC on browsers that cannot decode it
  }
}

/** Compresses, gets a signature from our server, and uploads straight to Cloudinary. */
export async function uploadReceipt(projectId: string, original: File): Promise<Attachment> {
  if (!ALLOWED_UPLOAD_TYPES.includes(original.type)) throw new Error("Only photos and PDFs can be attached");
  const file = await compressImage(original);
  if (file.size > MAX_UPLOAD_BYTES) throw new Error("File is larger than 10 MB");

  const sig = await api<{ uploadUrl: string; apiKey: string; timestamp: number; folder: string; signature: string }>(
    "/api/upload",
    { method: "POST", json: { projectId, type: file.type, size: file.size } },
  );
  const fd = new FormData();
  fd.append("file", file);
  fd.append("api_key", sig.apiKey);
  fd.append("timestamp", String(sig.timestamp));
  fd.append("folder", sig.folder);
  fd.append("signature", sig.signature);
  const res = await fetch(sig.uploadUrl, { method: "POST", body: fd });
  const data = await res.json();
  if (!res.ok) throw new Error(data?.error?.message ?? "Upload failed");
  return { url: data.secure_url, publicId: data.public_id, type: file.type, size: data.bytes ?? file.size, name: original.name };
}
