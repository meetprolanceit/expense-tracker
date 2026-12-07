"use client";

import Link from "next/link";
import { useRef, useState, type PointerEvent } from "react";
import { CloudOff, Paperclip, Pencil, Trash2 } from "lucide-react";
import { Badge, cn } from "@/components/ui";
import type { Category, Expense, Member, Vendor } from "@/lib/client/types";
import { formatMoney } from "@/lib/money";
import { PAYMENT_MODE_LABELS, STATUS_LABELS } from "@/lib/constants";

const ACTIONS_WIDTH = 144;

/** One expense row. On touch screens, swipe left to reveal Edit / Delete. */
export function ExpenseCard({
  expense,
  href,
  category,
  vendor,
  paidBy,
  canModify,
  onEdit,
  onDelete,
}: {
  expense: Expense;
  href?: string;
  category?: Category;
  vendor?: Vendor;
  paidBy?: Member;
  canModify?: boolean;
  onEdit?: () => void;
  onDelete?: () => void;
}) {
  const [offset, setOffset] = useState(0);
  const start = useRef<{ x: number; y: number; base: number; swiping: boolean } | null>(null);
  const moved = useRef(false);
  const swipeable = canModify && !expense._pending;

  const onDown = (e: PointerEvent) => {
    if (!swipeable || e.pointerType === "mouse") return;
    start.current = { x: e.clientX, y: e.clientY, base: offset, swiping: false };
    moved.current = false;
  };
  const onMove = (e: PointerEvent) => {
    const s = start.current;
    if (!s) return;
    const dx = e.clientX - s.x;
    const dy = e.clientY - s.y;
    if (!s.swiping && Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy)) s.swiping = true;
    if (s.swiping) {
      moved.current = true;
      setOffset(Math.max(-ACTIONS_WIDTH, Math.min(0, s.base + dx)));
    }
  };
  const onUp = () => {
    if (!start.current) return;
    start.current = null;
    setOffset((o) => (o < -ACTIONS_WIDTH / 2 ? -ACTIONS_WIDTH : 0));
  };

  const pending = expense.amount - expense.paidAmount;
  const body = (
    <div className="flex items-center gap-3 p-3">
      <div
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-sm font-semibold text-white"
        style={{ background: category?.color ?? "#9ca3af" }}
        aria-hidden
      >
        {(category?.name ?? "?").slice(0, 1)}
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate font-medium">{expense.title}</p>
        <p className="truncate text-sm text-muted-foreground">
          {[category?.name, vendor?.name, paidBy?.name, PAYMENT_MODE_LABELS[expense.paymentMode]].filter(Boolean).join(" · ")}
        </p>
        <div className="mt-1 flex flex-wrap gap-1">
          {expense._pending && (
            <Badge tone="warning">
              <CloudOff className="h-3 w-3" /> Pending sync
            </Badge>
          )}
          {expense.status !== "paid" && (
            <Badge tone={expense.status === "pending" ? "critical" : "warning"}>
              {STATUS_LABELS[expense.status]}
              {expense.status === "partial" && ` · ${formatMoney(pending)} due`}
            </Badge>
          )}
          {expense.attachments?.length > 0 && (
            <Badge>
              <Paperclip className="h-3 w-3" /> {expense.attachments.length}
            </Badge>
          )}
        </div>
      </div>
      <p className="tabular shrink-0 text-right font-semibold">{formatMoney(expense.amount)}</p>
    </div>
  );

  return (
    <div className="relative overflow-hidden rounded-2xl border bg-card">
      {swipeable && (
        <div className="absolute inset-y-0 right-0 flex" style={{ width: ACTIONS_WIDTH }}>
          <button onClick={onEdit} className="flex flex-1 flex-col items-center justify-center gap-1 bg-muted text-xs">
            <Pencil className="h-5 w-5" /> Edit
          </button>
          <button onClick={onDelete} className="flex flex-1 flex-col items-center justify-center gap-1 bg-destructive text-xs text-white">
            <Trash2 className="h-5 w-5" /> Delete
          </button>
        </div>
      )}
      <div
        className={cn("relative bg-card touch-pan-y", !start.current && "transition-transform")}
        style={{ transform: `translateX(${offset}px)` }}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
      >
        {href && !expense._pending ? (
          <Link
            href={href}
            onClick={(e) => {
              if (moved.current || offset !== 0) {
                e.preventDefault();
                setOffset(0);
              }
            }}
            className="block hover:bg-muted/50"
          >
            {body}
          </Link>
        ) : (
          body
        )}
      </div>
    </div>
  );
}
