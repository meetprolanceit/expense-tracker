import { describe, expect, it } from "vitest";
import { can, canModifyExpense, roleOf } from "@/lib/permissions";
import { normalisePaid, expenseCreateSchema } from "@/lib/validations/expense";

describe("roles", () => {
  it("viewer can only view", () => {
    expect(can("viewer", "view")).toBe(true);
    expect(can("viewer", "createExpense")).toBe(false);
    expect(can("viewer", "manageVendors")).toBe(false);
  });
  it("editor can add but not manage the project", () => {
    expect(can("editor", "createExpense")).toBe(true);
    expect(can("editor", "manageProject")).toBe(false);
    expect(can("editor", "manageMembers")).toBe(false);
    expect(can("editor", "deleteVendor")).toBe(false);
  });
  it("owner can do everything", () => {
    for (const a of ["view", "createExpense", "manageVendors", "deleteVendor", "manageProject", "manageMembers", "deleteProject"] as const) {
      expect(can("owner", a)).toBe(true);
    }
  });
  it("non-member can do nothing", () => {
    expect(can(null, "view")).toBe(false);
    expect(roleOf([{ userId: "a", role: "owner" }], "b")).toBeNull();
    expect(roleOf([{ userId: "a", role: "editor" }], "a")).toBe("editor");
  });
});

describe("expense ownership", () => {
  const exp = { createdBy: "user-1" };
  it("editor edits only own expenses", () => {
    expect(canModifyExpense("editor", "user-1", exp)).toBe(true);
    expect(canModifyExpense("editor", "user-2", exp)).toBe(false);
  });
  it("owner edits any, viewer none", () => {
    expect(canModifyExpense("owner", "user-2", exp)).toBe(true);
    expect(canModifyExpense("viewer", "user-1", exp)).toBe(false);
  });
});

describe("expense validation", () => {
  const base = {
    clientId: "8b0c2c1e-0000-4000-8000-000000000000",
    title: "Cement",
    amount: 1900000,
    date: "2026-12-01T12:00:00.000Z",
    categoryId: "0123456789abcdef01234567",
  };
  it("accepts a minimal expense", () => {
    expect(expenseCreateSchema.safeParse(base).success).toBe(true);
  });
  it("rejects fractional paise and zero amounts", () => {
    expect(expenseCreateSchema.safeParse({ ...base, amount: 10.5 }).success).toBe(false);
    expect(expenseCreateSchema.safeParse({ ...base, amount: 0 }).success).toBe(false);
  });
  it("partial needs 0 < paid < amount", () => {
    expect(expenseCreateSchema.safeParse({ ...base, status: "partial" }).success).toBe(false);
    expect(expenseCreateSchema.safeParse({ ...base, status: "partial", paidAmount: 1900000 }).success).toBe(false);
    expect(expenseCreateSchema.safeParse({ ...base, status: "partial", paidAmount: 500000 }).success).toBe(true);
  });
  it("normalises paid amount from status", () => {
    expect(normalisePaid("paid", 100, 3)).toBe(100);
    expect(normalisePaid("pending", 100, 50)).toBe(0);
    expect(normalisePaid("partial", 100, 40)).toBe(40);
  });
});

describe("partial updates never reset fields", async () => {
  const { expenseUpdateSchema } = await import("@/lib/validations/expense");
  const { vendorUpdateSchema } = await import("@/lib/validations/vendor");
  it("expense update only contains the keys sent", () => {
    expect(expenseUpdateSchema.parse({ notes: "TMT 12mm" })).toEqual({ notes: "TMT 12mm" });
  });
  it("vendor update only contains the keys sent", () => {
    expect(vendorUpdateSchema.parse({ phone: "98765" })).toEqual({ phone: "98765" });
  });
});
