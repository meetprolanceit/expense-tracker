"use client";

import { useState } from "react";
import { Button, Chips, Input, Label, Textarea } from "@/components/ui";
import { SOURCE_TYPES, SOURCE_TYPE_LABELS, type SourceType } from "@/lib/constants";
import { fromPaise, toPaise } from "@/lib/money";
import type { FundSource } from "@/lib/client/types";

/** Add / edit a person or loan that money is received from. Loan fields appear only for loans. */
export function SourceForm({
  source,
  defaultType = "person",
  onSubmit,
  saving,
}: {
  source?: Partial<FundSource>;
  defaultType?: SourceType;
  onSubmit: (body: Record<string, unknown>) => void;
  saving?: boolean;
}) {
  const [type, setType] = useState<SourceType>(source?.type ?? defaultType);
  const [error, setError] = useState("");

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        const fd = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
        if (!fd.name?.trim()) return setError("Name is required");
        const sanctioned = fd.sanctionedAmount ? toPaise(fd.sanctionedAmount) : 0;
        if (Number.isNaN(sanctioned)) return setError("Enter a valid loan amount");
        const rate = fd.interestRate ? Number(fd.interestRate) : null;
        onSubmit({
          name: fd.name,
          type,
          phone: fd.phone,
          relation: type === "person" ? fd.relation : undefined,
          bankName: type === "loan" ? fd.bankName : undefined,
          loanAccountNumber: type === "loan" ? fd.loanAccountNumber : undefined,
          sanctionedAmount: type === "loan" ? sanctioned : 0,
          interestRate: type === "loan" && rate !== null && !Number.isNaN(rate) ? rate : null,
          notes: fd.notes,
        });
      }}
    >
      <div>
        <Label>Type</Label>
        <Chips options={SOURCE_TYPES.map((t) => ({ value: t, label: SOURCE_TYPE_LABELS[t] }))} value={type} onChange={setType} />
      </div>
      <div>
        <Label htmlFor="s-name">{type === "loan" ? "Loan name" : type === "own" ? "Name" : "Person's name"}</Label>
        <Input
          id="s-name"
          name="name"
          defaultValue={source?.name}
          placeholder={type === "loan" ? "e.g. SBI Home Loan" : type === "own" ? "e.g. Our savings" : "e.g. Rakesh Mama"}
          required
          autoFocus
        />
        {error && <p className="mt-1 text-sm text-destructive">{error}</p>}
      </div>

      {type === "loan" && (
        <>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="s-sanctioned">Sanctioned amount (₹)</Label>
              <Input id="s-sanctioned" name="sanctionedAmount" inputMode="decimal" placeholder="30,00,000" defaultValue={source?.sanctionedAmount ? String(fromPaise(source.sanctionedAmount)) : ""} />
            </div>
            <div>
              <Label htmlFor="s-rate">Interest % / year</Label>
              <Input id="s-rate" name="interestRate" inputMode="decimal" placeholder="8.5" defaultValue={source?.interestRate ?? ""} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="s-bank">Bank / lender</Label>
              <Input id="s-bank" name="bankName" defaultValue={source?.bankName} placeholder="SBI" />
            </div>
            <div>
              <Label htmlFor="s-acc">Loan account no.</Label>
              <Input id="s-acc" name="loanAccountNumber" defaultValue={source?.loanAccountNumber} />
            </div>
          </div>
        </>
      )}

      {type === "person" && (
        <div className="grid grid-cols-2 gap-3">
          <div>
            <Label htmlFor="s-relation">Relation</Label>
            <Input id="s-relation" name="relation" defaultValue={source?.relation} placeholder="Brother, Uncle…" />
          </div>
          <div>
            <Label htmlFor="s-phone">Phone</Label>
            <Input id="s-phone" name="phone" type="tel" defaultValue={source?.phone} />
          </div>
        </div>
      )}

      <div>
        <Label htmlFor="s-notes">Notes</Label>
        <Textarea id="s-notes" name="notes" rows={2} defaultValue={source?.notes} placeholder={type === "person" ? "e.g. To be returned after 2 years" : ""} />
      </div>
      <Button type="submit" className="w-full" loading={saving}>
        Save
      </Button>
    </form>
  );
}
