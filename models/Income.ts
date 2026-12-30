import { Schema, model, models, type InferSchemaType, type Model } from "mongoose";
import { INCOME_STATUSES, PAYMENT_MODES } from "@/lib/constants";

const AttachmentSchema = new Schema(
  { url: String, publicId: String, type: String, size: Number, name: String },
  { _id: false },
);

/** One payment received: a loan disbursement, a cheque from a relative, own savings put in… */
const IncomeSchema = new Schema(
  {
    projectId: { type: Schema.Types.ObjectId, ref: "Project", required: true },
    sourceId: { type: Schema.Types.ObjectId, ref: "FundSource", required: true },
    title: { type: String, required: true, trim: true },
    amount: { type: Number, required: true }, // paise
    date: { type: Date, required: true },
    status: { type: String, enum: INCOME_STATUSES, default: "received" },
    mode: { type: String, enum: PAYMENT_MODES, default: "bank" },
    chequeNumber: String,
    bankName: String,
    reference: String, // UTR / transaction id / disbursement number
    receivedBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
    attachments: { type: [AttachmentSchema], default: [] },
    notes: String,
    createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
    updatedBy: { type: Schema.Types.ObjectId, ref: "User" },
    clientId: { type: String, required: true },
    isDeleted: { type: Boolean, default: false },
  },
  { timestamps: true },
);

IncomeSchema.index({ projectId: 1, isDeleted: 1, date: -1 });
IncomeSchema.index({ projectId: 1, sourceId: 1 });
IncomeSchema.index({ clientId: 1 }, { unique: true });

export type IncomeDoc = InferSchemaType<typeof IncomeSchema>;
export const Income: Model<IncomeDoc> = models.Income || model<IncomeDoc>("Income", IncomeSchema);
