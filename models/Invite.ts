import { Schema, model, models, type InferSchemaType, type Model } from "mongoose";
import { ROLES } from "@/lib/constants";

const InviteSchema = new Schema({
  projectId: { type: Schema.Types.ObjectId, ref: "Project", required: true },
  email: { type: String, lowercase: true, trim: true },
  role: { type: String, enum: ROLES.filter((r) => r !== "owner"), default: "editor" },
  token: { type: String, required: true, unique: true },
  invitedBy: { type: Schema.Types.ObjectId, ref: "User" },
  expiresAt: { type: Date, required: true },
  acceptedAt: Date,
  acceptedBy: { type: Schema.Types.ObjectId, ref: "User" },
});

export type InviteDoc = InferSchemaType<typeof InviteSchema>;
export const Invite: Model<InviteDoc> = models.Invite || model<InviteDoc>("Invite", InviteSchema);
