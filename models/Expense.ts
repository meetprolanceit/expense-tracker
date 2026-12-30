import { Schema, model, models, type InferSchemaType, type Model } from "mongoose";
import { EXPENSE_STATUSES, PAYMENT_MODES } from "@/lib/constants";

const AttachmentSchema = new Schema(
  { url: String, publicId: String, type: String, size: Number, name: String },
  { _id: false },
);

const ExpenseSchema = new Schema(
  {
    projectId: { type: Schema.Types.ObjectId, ref: "Project", required: true },
    title: { type: String, required: true, trim: true },
    description: String,
    amount: { type: Number, required: true }, // paise
    paidAmount: { type: Number, required: true }, // paise
    status: { type: String, enum: EXPENSE_STATUSES, default: "paid" },
    date: { type: Date, required: true },
    categoryId: { type: Schema.Types.ObjectId, ref: "Category", required: true },
    subCategory: String,
    phase: String,
    vendorId: { type: Schema.Types.ObjectId, ref: "Vendor", default: null },
    paidBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
    paymentMode: { type: String, enum: PAYMENT_MODES, default: "cash" },
    quantity: Number,
    unit: String,
    rate: Number, // paise per unit
    attachments: { type: [AttachmentSchema], default: [] },
    tags: { type: [String], default: [] },
    notes: String,
    createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
    updatedBy: { type: Schema.Types.ObjectId, ref: "User" },
    clientId: { type: String, required: true }, // device UUID; offline sync never creates duplicates
    isDeleted: { type: Boolean, default: false },
  },
  { timestamps: true },
);

ExpenseSchema.index({ projectId: 1, isDeleted: 1, date: -1, createdAt: -1 });
ExpenseSchema.index({ projectId: 1, categoryId: 1 });
ExpenseSchema.index({ projectId: 1, paidBy: 1 });
ExpenseSchema.index({ clientId: 1 }, { unique: true });
ExpenseSchema.index({ title: "text", notes: "text", description: "text" });

export type ExpenseDoc = InferSchemaType<typeof ExpenseSchema>;
export const Expense: Model<ExpenseDoc> = models.Expense || model<ExpenseDoc>("Expense", ExpenseSchema);
