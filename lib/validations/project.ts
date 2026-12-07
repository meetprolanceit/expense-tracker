import { z } from "zod";
import { objectId, optionalText, paise } from "./common";

export const projectCreateSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(100),
  location: optionalText(200),
  startDate: z.coerce.date().optional().nullable(),
  currency: z.string().length(3).default("INR"),
  totalBudget: paise.default(0),
});

export const projectUpdateSchema = z.object({
  name: z.string().trim().min(1).max(100).optional(),
  location: optionalText(200),
  startDate: z.coerce.date().optional().nullable(),
  currency: z.string().length(3).optional(),
  totalBudget: paise.optional(),
  categoryBudgets: z.array(z.object({ categoryId: objectId, amount: paise })).max(200).optional(),
  phaseBudgets: z.array(z.object({ phase: z.string().min(1).max(50), amount: paise })).max(50).optional(),
});

export const inviteSchema = z.object({
  email: z.email().optional().or(z.literal("").transform(() => undefined)),
  role: z.enum(["editor", "viewer"]).default("editor"),
});

export const memberUpdateSchema = z.object({ role: z.enum(["owner", "editor", "viewer"]) });

export const categoryCreateSchema = z.object({
  name: z.string().trim().min(1).max(60),
  color: z.string().regex(/^#[0-9a-f]{6}$/i).default("#9ca3af"),
  icon: z.string().max(40).default("tag"),
});

export const registerSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(80),
  email: z.email("Enter a valid email"),
  password: z.string().min(8, "Use at least 8 characters").max(100),
});
