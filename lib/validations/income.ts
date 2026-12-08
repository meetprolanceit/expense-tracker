import { z } from "zod";
import { INCOME_STATUSES, PAYMENT_MODES, SOURCE_TYPES } from "@/lib/constants";
import { objectId, optionalText, paise } from "./common";
import { attachmentSchema } from "./expense";

// No defaults in the shared fields: Zod 4's .partial() would still apply them on updates.
const incomeFields = {
  sourceId: objectId,
  title: z.string().trim().min(1, "Title is required").max(200),
  amount: paise.refine((v) => v > 0, "Amount must be more than zero"),
  date: z.coerce.date(),
  status: z.enum(INCOME_STATUSES),
  mode: z.enum(PAYMENT_MODES),
  chequeNumber: optionalText(30),
  bankName: optionalText(100),
  reference: optionalText(100),
  receivedBy: objectId.optional(),
  attachments: z.array(attachmentSchema).max(10),
  notes: optionalText(2000),
};

export const incomeCreateSchema = z.object({
  ...incomeFields,
  status: incomeFields.status.default("received"),
  mode: incomeFields.mode.default("bank"),
  attachments: incomeFields.attachments.default([]),
  clientId: z.string().min(8).max(64),
});
export const incomeUpdateSchema = z.object(incomeFields).partial();
export type IncomeCreate = z.output<typeof incomeCreateSchema>;

export const incomeFilterSchema = z.object({
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
  sourceId: objectId.optional(),
  sourceType: z.enum(SOURCE_TYPES).optional(),
  receivedBy: objectId.optional(),
  status: z.enum(INCOME_STATUSES).optional(),
  mode: z.enum(PAYMENT_MODES).optional(),
  q: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(500).default(50),
});
export type IncomeFilter = z.output<typeof incomeFilterSchema>;

const sourceFields = {
  name: z.string().trim().min(1, "Name is required").max(120),
  type: z.enum(SOURCE_TYPES),
  phone: optionalText(20),
  relation: optionalText(50),
  bankName: optionalText(100),
  loanAccountNumber: optionalText(50),
  sanctionedAmount: paise,
  interestRate: z.number().min(0).max(100).optional().nullable(),
  notes: optionalText(1000),
};
export const sourceCreateSchema = z.object({
  ...sourceFields,
  type: sourceFields.type.default("person"),
  sanctionedAmount: sourceFields.sanctionedAmount.default(0),
});
export const sourceUpdateSchema = z.object(sourceFields).partial();
