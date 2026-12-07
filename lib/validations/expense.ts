import { z } from "zod";
import { EXPENSE_STATUSES, PAYMENT_MODES } from "@/lib/constants";
import { objectId, optionalText, paise } from "./common";

export const attachmentSchema = z.object({
  url: z.url(),
  publicId: z.string().max(300).optional(),
  type: z.string().max(100).optional(),
  size: z.number().int().nonnegative().optional(),
  name: z.string().max(300).optional(),
});

const baseFields = {
  title: z.string().trim().min(1, "Title is required").max(200),
  description: optionalText(2000),
  amount: paise.refine((v) => v > 0, "Amount must be more than zero"),
  paidAmount: paise.optional(),
  status: z.enum(EXPENSE_STATUSES),
  date: z.coerce.date(),
  categoryId: objectId,
  subCategory: optionalText(100),
  phase: optionalText(50),
  vendorId: objectId.optional().nullable().or(z.literal("").transform(() => null)),
  paidBy: objectId.optional(),
  paymentMode: z.enum(PAYMENT_MODES),
  quantity: z.number().positive().optional().nullable(),
  unit: optionalText(30),
  rate: paise.optional().nullable(),
  attachments: z.array(attachmentSchema).max(10),
  tags: z.array(z.string().trim().min(1).max(40)).max(20),
  notes: optionalText(2000),
};

// Defaults live only on create. In Zod 4, .partial() still applies defaults, so an update
// schema with defaults would silently reset fields the client did not send.
const createDefaults = {
  status: baseFields.status.default("paid"),
  paymentMode: baseFields.paymentMode.default("cash"),
  attachments: baseFields.attachments.default([]),
  tags: baseFields.tags.default([]),
};

function checkPartial(v: { status?: string; amount?: number; paidAmount?: number }, ctx: z.RefinementCtx) {
  if (v.status === "partial") {
    if (v.paidAmount === undefined || v.paidAmount <= 0 || (v.amount !== undefined && v.paidAmount >= v.amount)) {
      ctx.addIssue({
        code: "custom",
        path: ["paidAmount"],
        message: "For a partial payment, the paid amount must be more than 0 and less than the total",
      });
    }
  }
}

export const expenseCreateSchema = z
  .object({ ...baseFields, ...createDefaults, clientId: z.string().min(8).max(64) })
  .superRefine(checkPartial);

export const expenseUpdateSchema = z.object(baseFields).partial().superRefine(checkPartial);

export type ExpenseCreateInput = z.input<typeof expenseCreateSchema>;
export type ExpenseCreate = z.output<typeof expenseCreateSchema>;

/** Keeps paidAmount consistent with status: paid = full, pending = 0, partial = as entered. */
export function normalisePaid(status: string, amount: number, paidAmount?: number): number {
  if (status === "paid") return amount;
  if (status === "pending") return 0;
  return Math.min(paidAmount ?? 0, amount);
}

export const syncBatchSchema = z.object({
  expenses: z.array(z.unknown()).min(1).max(100),
});

export const expenseFilterSchema = z.object({
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
  categoryId: objectId.optional(),
  phase: z.string().max(50).optional(),
  paidBy: objectId.optional(),
  vendorId: objectId.optional(),
  paymentMode: z.enum(PAYMENT_MODES).optional(),
  status: z.enum(EXPENSE_STATUSES).optional(),
  q: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(500).default(50),
});
export type ExpenseFilter = z.output<typeof expenseFilterSchema>;
