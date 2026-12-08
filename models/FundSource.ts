import { Schema, model, models, type InferSchemaType, type Model } from "mongoose";
import { SOURCE_TYPES } from "@/lib/constants";

/** Where money comes from: a bank loan, a family member, own savings… */
const FundSourceSchema = new Schema(
  {
    projectId: { type: Schema.Types.ObjectId, ref: "Project", required: true },
    name: { type: String, required: true, trim: true },
    type: { type: String, enum: SOURCE_TYPES, default: "person" },
    phone: String,
    relation: String, // for people: "Brother", "Uncle"…
    // Loan details
    bankName: String,
    loanAccountNumber: String,
    sanctionedAmount: { type: Number, default: 0 }, // paise
    interestRate: Number, // % per year
    notes: String,
    isDeleted: { type: Boolean, default: false },
  },
  { timestamps: true },
);

FundSourceSchema.index({ projectId: 1, name: 1 });

export type FundSourceDoc = InferSchemaType<typeof FundSourceSchema>;
export const FundSource: Model<FundSourceDoc> =
  models.FundSource || model<FundSourceDoc>("FundSource", FundSourceSchema);
