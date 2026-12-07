import { Schema, model, models, type InferSchemaType, type Model } from "mongoose";
import { ROLES } from "@/lib/constants";

const MemberSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    role: { type: String, enum: ROLES, required: true },
    joinedAt: { type: Date, default: Date.now },
  },
  { _id: false },
);

const ProjectSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    location: { type: String, trim: true },
    startDate: Date,
    currency: { type: String, default: "INR" },
    totalBudget: { type: Number, default: 0 }, // paise
    ownerId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    members: { type: [MemberSchema], default: [] },
    inviteCode: { type: String, required: true, unique: true },
    categoryBudgets: {
      type: [{ categoryId: { type: Schema.Types.ObjectId, ref: "Category" }, amount: Number, _id: false }],
      default: [],
    },
    phaseBudgets: { type: [{ phase: String, amount: Number, _id: false }], default: [] },
  },
  { timestamps: true },
);

ProjectSchema.index({ "members.userId": 1 });

export type ProjectDoc = InferSchemaType<typeof ProjectSchema>;
export const Project: Model<ProjectDoc> = models.Project || model<ProjectDoc>("Project", ProjectSchema);
