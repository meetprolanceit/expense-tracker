"use client";

import { useState } from "react";
import { Button, Input, Label, Select, Textarea } from "@/components/ui";
import { VENDOR_TYPES, VENDOR_TYPE_LABELS } from "@/lib/constants";
import type { Vendor } from "@/lib/client/types";

export function VendorForm({ vendor, onSubmit, saving }: { vendor?: Partial<Vendor>; onSubmit: (v: Record<string, string>) => void; saving?: boolean }) {
  const [error, setError] = useState("");
  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        const fd = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
        if (!fd.name?.trim()) return setError("Name is required");
        onSubmit(fd);
      }}
    >
      <div>
        <Label htmlFor="v-name">Name</Label>
        <Input id="v-name" name="name" defaultValue={vendor?.name} required autoFocus />
        {error && <p className="mt-1 text-sm text-destructive">{error}</p>}
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <Label htmlFor="v-phone">Phone</Label>
          <Input id="v-phone" name="phone" type="tel" defaultValue={vendor?.phone} />
        </div>
        <div>
          <Label htmlFor="v-type">Type</Label>
          <Select id="v-type" name="type" defaultValue={vendor?.type ?? "material"}>
            {VENDOR_TYPES.map((t) => (
              <option key={t} value={t}>
                {VENDOR_TYPE_LABELS[t]}
              </option>
            ))}
          </Select>
        </div>
      </div>
      <div>
        <Label htmlFor="v-gst">GST number</Label>
        <Input id="v-gst" name="gstNumber" defaultValue={vendor?.gstNumber} className="uppercase" />
      </div>
      <div>
        <Label htmlFor="v-address">Address</Label>
        <Input id="v-address" name="address" defaultValue={vendor?.address} />
      </div>
      <div>
        <Label htmlFor="v-notes">Notes</Label>
        <Textarea id="v-notes" name="notes" defaultValue={vendor?.notes} rows={2} />
      </div>
      <Button type="submit" className="w-full" loading={saving}>
        Save vendor
      </Button>
    </form>
  );
}
