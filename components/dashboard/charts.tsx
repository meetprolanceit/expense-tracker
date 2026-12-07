"use client";

import { useState } from "react";
import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { format } from "date-fns";
import { formatMoney, formatMoneyShort } from "@/lib/money";
import { cn } from "@/components/ui";

// Validated categorical slots (see globals.css). Fixed order; never cycled.
const SLOTS = ["var(--series-1)", "var(--series-2)", "var(--series-3)", "var(--series-4)", "var(--series-5)"];
const OTHER = "var(--series-other)";

function TooltipBox({ title, value, sub }: { title: string; value: string; sub?: string }) {
  return (
    <div className="rounded-xl border bg-card px-3 py-2 text-sm shadow-lg">
      <p className="text-muted-foreground">{title}</p>
      <p className="tabular font-semibold">{value}</p>
      {sub && <p className="text-xs text-muted-foreground">{sub}</p>}
    </div>
  );
}

/**
 * Category share as a donut: the five largest categories plus "Other", so no more than six
 * colours are on screen. The legend doubles as the value table, so colour never carries identity alone.
 */
export function CategoryDonut({ data }: { data: { categoryId: string; name: string; amount: number }[] }) {
  const [active, setActive] = useState<number | null>(null);
  const sorted = data.filter((d) => d.amount > 0).sort((a, b) => b.amount - a.amount);
  const top = sorted.slice(0, 5).map((d, i) => ({ ...d, color: SLOTS[i] }));
  const rest = sorted.slice(5);
  const slices = rest.length
    ? [...top, { categoryId: "other", name: `Other (${rest.length})`, amount: rest.reduce((a, d) => a + d.amount, 0), color: OTHER }]
    : top;
  const total = slices.reduce((a, d) => a + d.amount, 0);
  if (!total) return <p className="py-10 text-center text-sm text-muted-foreground">No spending yet</p>;

  return (
    <div className="flex flex-col items-center gap-4 sm:flex-row">
      <div className="relative h-48 w-48 shrink-0">
        <ResponsiveContainer>
          <PieChart>
            <Pie
              data={slices}
              dataKey="amount"
              nameKey="name"
              innerRadius="62%"
              outerRadius="100%"
              paddingAngle={1}
              stroke="var(--card)"
              strokeWidth={2}
              onMouseEnter={(_, i) => setActive(i)}
              onMouseLeave={() => setActive(null)}
              isAnimationActive={false}
            >
              {slices.map((s, i) => (
                <Cell key={s.categoryId} fill={s.color} opacity={active === null || active === i ? 1 : 0.4} />
              ))}
            </Pie>
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
          {active !== null ? (
            <>
              <span className="max-w-28 truncate text-xs text-muted-foreground">{slices[active].name}</span>
              <span className="tabular font-semibold">{formatMoneyShort(slices[active].amount)}</span>
              <span className="text-xs text-muted-foreground">{Math.round((slices[active].amount / total) * 100)}%</span>
            </>
          ) : (
            <>
              <span className="text-xs text-muted-foreground">Total</span>
              <span className="tabular font-semibold">{formatMoneyShort(total)}</span>
            </>
          )}
        </div>
      </div>
      <table className="w-full text-sm">
        <caption className="sr-only">Spending by category</caption>
        <tbody>
          {slices.map((s, i) => (
            <tr
              key={s.categoryId}
              onMouseEnter={() => setActive(i)}
              onMouseLeave={() => setActive(null)}
              className={cn("border-b last:border-0", active === i && "bg-muted")}
            >
              <td className="py-1.5 pr-2">
                <span className="inline-flex items-center gap-2">
                  <span className="h-2.5 w-2.5 shrink-0 rounded-sm" style={{ background: s.color }} aria-hidden />
                  <span className="truncate">{s.name}</span>
                </span>
              </td>
              <td className="tabular py-1.5 text-right text-muted-foreground">{Math.round((s.amount / total) * 100)}%</td>
              <td className="tabular py-1.5 pl-3 text-right font-medium">{formatMoney(s.amount)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Month-wise spending, one series, last 12 months with empty months filled in. */
export function MonthlyBar({ data }: { data: { month: string; amount: number }[] }) {
  if (!data.length) return <p className="py-10 text-center text-sm text-muted-foreground">No spending yet</p>;
  const last = data[data.length - 1].month;
  const [ly, lm] = last.split("-").map(Number);
  const months: { month: string; amount: number; label: string }[] = [];
  const map = new Map(data.map((d) => [d.month, d.amount]));
  const first = data[0].month;
  // Up to the last 12 months, starting no earlier than the first month with spending.
  for (let i = 11; i >= 0; i--) {
    const d = new Date(ly, lm - 1 - i, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    if (key < first) continue;
    months.push({ month: key, amount: map.get(key) ?? 0, label: format(d, "MMM yy") });
  }
  return (
    <div className="h-56">
      <ResponsiveContainer>
        <BarChart data={months} margin={{ top: 8, right: 4, left: 0, bottom: 0 }} barCategoryGap="20%">
          <CartesianGrid vertical={false} stroke="var(--grid)" />
          <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fill: "var(--muted-foreground)", fontSize: 12 }} />
          <YAxis
            tickFormatter={(v) => formatMoneyShort(v)}
            tickLine={false}
            axisLine={false}
            width={56}
            tick={{ fill: "var(--muted-foreground)", fontSize: 12 }}
          />
          <Tooltip
            cursor={{ fill: "var(--muted)" }}
            content={({ active, payload }) =>
              active && payload?.[0] ? (
                <TooltipBox title={format(new Date(`${payload[0].payload.month}-01T12:00:00`), "MMMM yyyy")} value={formatMoney(payload[0].payload.amount)} />
              ) : null
            }
          />
          <Bar dataKey="amount" fill="var(--series-1)" radius={[4, 4, 0, 0]} maxBarSize={36} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Ranked horizontal bars in one hue, values as text. Used for "who paid how much" and phases. */
export function RankedBars({ rows, empty = "Nothing yet" }: { rows: { key: string; label: string; amount: number; sub?: string }[]; empty?: string }) {
  const max = Math.max(...rows.map((r) => r.amount), 1);
  if (!rows.length) return <p className="py-6 text-center text-sm text-muted-foreground">{empty}</p>;
  return (
    <ul className="space-y-3">
      {rows.map((r) => (
        <li key={r.key} title={`${r.label}: ${formatMoney(r.amount)}`}>
          <div className="mb-1 flex items-baseline justify-between gap-2 text-sm">
            <span className="truncate">
              {r.label} {r.sub && <span className="text-muted-foreground">· {r.sub}</span>}
            </span>
            <span className="tabular shrink-0 font-medium">{formatMoney(r.amount)}</span>
          </div>
          <div className="h-2 rounded-full bg-muted">
            <div className="h-2 rounded-full" style={{ width: `${(r.amount / max) * 100}%`, background: "var(--series-1)" }} />
          </div>
        </li>
      ))}
    </ul>
  );
}
