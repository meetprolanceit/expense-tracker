import { z } from "zod";
import { VENDOR_TYPES } from "@/lib/constants";
import { optionalText } from "./common";

const fields = {
  name: z.string().trim().min(1, "Name is required").max(120),
  phone: optionalText(20),
  type: z.enum(VENDOR_TYPES),
  gstNumber: optionalText(20),
  address: optionalText(300),
  notes: optionalText(1000),
};

export const vendorCreateSchema = z.object({ ...fields, type: fields.type.default("material") });

// No defaults here: Zod 4's .partial() would still apply them and overwrite stored values.
export const vendorUpdateSchema = z.object(fields).partial();
