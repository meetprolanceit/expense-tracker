/**
 * All amounts are stored as integer paise (1 rupee = 100 paise) so totals never pick up
 * floating-point rounding errors. Convert only at the edges: user input and display.
 */

/** Converts a rupee value typed by the user ("1,250.5", 1250.5) to integer paise. */
export function toPaise(rupees: string | number): number {
  if (typeof rupees === "number") {
    if (!Number.isFinite(rupees)) return NaN;
    return Math.round(rupees * 100);
  }
  const cleaned = rupees.replace(/[₹,\s]/g, "");
  if (!/^-?\d*(\.\d{0,2})?$/.test(cleaned) || cleaned === "" || cleaned === "-") return NaN;
  const negative = cleaned.startsWith("-");
  const [whole, frac = ""] = cleaned.replace("-", "").split(".");
  const paise = Number(whole || "0") * 100 + Number((frac + "00").slice(0, 2));
  return negative ? -paise : paise;
}

/** Converts integer paise to a rupee number (for form inputs, not for maths). */
export function fromPaise(paise: number): number {
  return paise / 100;
}

/** Sums paise amounts. Integers only, so the result is exact. */
export function sumPaise(values: number[]): number {
  return values.reduce((a, b) => a + b, 0);
}

const formatters = new Map<string, Intl.NumberFormat>();
function formatter(currency: string, decimals: boolean) {
  const key = `${currency}-${decimals}`;
  let f = formatters.get(key);
  if (!f) {
    f = new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency,
      minimumFractionDigits: decimals ? 2 : 0,
      maximumFractionDigits: decimals ? 2 : 0,
    });
    formatters.set(key, f);
  }
  return f;
}

/**
 * Formats paise in Indian style, e.g. 125000000 -> "₹12,50,000".
 * Paise are shown only when the amount is not a whole number of rupees.
 */
export function formatMoney(paise: number, currency = "INR"): string {
  const hasFraction = paise % 100 !== 0;
  return formatter(currency, hasFraction).format(paise / 100);
}

/** Short form for chart axes: ₹1.2L, ₹3.4Cr, ₹950. */
export function formatMoneyShort(paise: number): string {
  const r = paise / 100;
  const abs = Math.abs(r);
  if (abs >= 1e7) return `₹${+(r / 1e7).toFixed(2)}Cr`;
  if (abs >= 1e5) return `₹${+(r / 1e5).toFixed(2)}L`;
  if (abs >= 1e3) return `₹${+(r / 1e3).toFixed(1)}K`;
  return `₹${Math.round(r)}`;
}

/** Percentage of budget used, rounded to one decimal. Returns 0 when there is no budget. */
export function percentUsed(spentPaise: number, budgetPaise: number): number {
  if (!budgetPaise || budgetPaise <= 0) return 0;
  return Math.round((spentPaise / budgetPaise) * 1000) / 10;
}

export type BudgetLevel = "ok" | "warning" | "over";
/** Warning above 80% of budget, over above 100%. */
export function budgetLevel(spentPaise: number, budgetPaise: number): BudgetLevel {
  const pct = percentUsed(spentPaise, budgetPaise);
  if (pct > 100) return "over";
  if (pct >= 80) return "warning";
  return "ok";
}
