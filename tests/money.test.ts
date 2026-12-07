import { describe, expect, it } from "vitest";
import { budgetLevel, formatMoney, formatMoneyShort, percentUsed, sumPaise, toPaise } from "@/lib/money";

describe("toPaise", () => {
  it("parses rupee strings exactly", () => {
    expect(toPaise("1250")).toBe(125000);
    expect(toPaise("1,250.5")).toBe(125050);
    expect(toPaise("₹ 12,50,000.05")).toBe(125000005);
    expect(toPaise("0.1")).toBe(10);
    expect(toPaise(".99")).toBe(99);
  });
  it("avoids floating point errors on numbers", () => {
    expect(toPaise(0.1 + 0.2)).toBe(30);
    expect(toPaise(19.99)).toBe(1999);
  });
  it("rejects garbage and more than 2 decimals", () => {
    expect(toPaise("abc")).toBeNaN();
    expect(toPaise("1.234")).toBeNaN();
    expect(toPaise("")).toBeNaN();
  });
});

describe("totals", () => {
  it("sum of many small amounts is exact", () => {
    const amounts = Array.from({ length: 1000 }, () => toPaise("0.10"));
    expect(sumPaise(amounts)).toBe(10000);
    expect(formatMoney(sumPaise(amounts))).toBe("₹100");
  });
});

describe("formatMoney", () => {
  it("uses Indian digit grouping", () => {
    expect(formatMoney(125000000)).toBe("₹12,50,000");
    expect(formatMoney(1234567890)).toBe("₹1,23,45,678.90");
    expect(formatMoney(0)).toBe("₹0");
  });
  it("short form", () => {
    expect(formatMoneyShort(125000000)).toBe("₹12.5L");
    expect(formatMoneyShort(3_40_00_000_00)).toBe("₹3.4Cr");
    expect(formatMoneyShort(95000)).toBe("₹950");
  });
});

describe("budget", () => {
  it("percent and levels", () => {
    expect(percentUsed(50, 100)).toBe(50);
    expect(percentUsed(10, 0)).toBe(0);
    expect(budgetLevel(79, 100)).toBe("ok");
    expect(budgetLevel(80, 100)).toBe("warning");
    expect(budgetLevel(100, 100)).toBe("warning");
    expect(budgetLevel(101, 100)).toBe("over");
  });
});
