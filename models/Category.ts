import { Schema, model, models, type InferSchemaType, type Model } from "mongoose";

const CategorySchema = new Schema({
  projectId: { type: Schema.Types.ObjectId, ref: "Project", default: null }, // null = default for all projects
  name: { type: String, required: true, trim: true },
  icon: { type: String, default: "tag" },
  color: { type: String, default: "#9ca3af" },
  isDefault: { type: Boolean, default: false },
});

CategorySchema.index({ projectId: 1, name: 1 }, { unique: true });

export type CategoryDoc = InferSchemaType<typeof CategorySchema>;
export const Category: Model<CategoryDoc> = models.Category || model<CategoryDoc>("Category", CategorySchema);
