import { describe, expect, it } from "vitest";
import { incomeCreateSchema, incomeUpdateSchema, sourceCreateSchema, sourceUpdateSchema } from "@/lib/validations/income";
import { can } from "@/lib/permissions";

const base = {
  clientId: "8b0c2c1e-0000-4000-8000-000000000001",
  sourceId: "0123456789abcdef01234567",
  title: "1st disbursement",
  amount: 5_00_000_00,
  date: "2026-12-01T12:00:00.000Z",
};

describe("income validation", () => {
  it("accepts a minimal entry with defaults", () => {
    const r = incomeCreateSchema.parse(base);
    expect(r.status).toBe("received");
    expect(r.mode).toBe("bank");
  });
  it("rejects zero and fractional paise", () => {
    expect(incomeCreateSchema.safeParse({ ...base, amount: 0 }).success).toBe(false);
    expect(incomeCreateSchema.safeParse({ ...base, amount: 1.5 }).success).toBe(false);
  });
  it("updates contain only the keys sent (no defaults re-applied)", () => {
    expect(incomeUpdateSchema.parse({ status: "received" })).toEqual({ status: "received" });
    expect(sourceUpdateSchema.parse({ phone: "999" })).toEqual({ phone: "999" });
  });
  it("source defaults", () => {
    expect(sourceCreateSchema.parse({ name: "SBI Home Loan", type: "loan", sanctionedAmount: 30_00_000_00 }).type).toBe("loan");
    expect(sourceCreateSchema.parse({ name: "Mama" }).type).toBe("person");
  });
});

describe("income roles", () => {
  it("viewer cannot add income or sources; editor can; only owner deletes sources", () => {
    expect(can("viewer", "createIncome")).toBe(false);
    expect(can("viewer", "manageSources")).toBe(false);
    expect(can("editor", "createIncome")).toBe(true);
    expect(can("editor", "deleteSource")).toBe(false);
    expect(can("owner", "deleteSource")).toBe(true);
  });
});
