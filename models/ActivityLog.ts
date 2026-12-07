import { Schema, model, models, type InferSchemaType, type Model } from "mongoose";

const ActivityLogSchema = new Schema({
  projectId: { type: Schema.Types.ObjectId, ref: "Project", required: true },
  userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
  action: { type: String, required: true }, // created | updated | deleted | joined | ...
  entity: { type: String, required: true }, // expense | vendor | project | member
  entityId: { type: Schema.Types.ObjectId },
  meta: { type: Schema.Types.Mixed, default: {} },
  createdAt: { type: Date, default: Date.now },
});

ActivityLogSchema.index({ projectId: 1, createdAt: -1 });
ActivityLogSchema.index({ entityId: 1, createdAt: -1 });

export type ActivityLogDoc = InferSchemaType<typeof ActivityLogSchema>;
export const ActivityLog: Model<ActivityLogDoc> =
  models.ActivityLog || model<ActivityLogDoc>("ActivityLog", ActivityLogSchema);
