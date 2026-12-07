import { Schema, model, models, type InferSchemaType, type Model } from "mongoose";
import { VENDOR_TYPES } from "@/lib/constants";

const VendorSchema = new Schema(
  {
    projectId: { type: Schema.Types.ObjectId, ref: "Project", required: true },
    name: { type: String, required: true, trim: true },
    phone: String,
    type: { type: String, enum: VENDOR_TYPES, default: "material" },
    gstNumber: String,
    address: String,
    notes: String,
    isDeleted: { type: Boolean, default: false },
  },
  { timestamps: true },
);

VendorSchema.index({ projectId: 1, name: 1 });

export type VendorDoc = InferSchemaType<typeof VendorSchema>;
export const Vendor: Model<VendorDoc> = models.Vendor || model<VendorDoc>("Vendor", VendorSchema);
