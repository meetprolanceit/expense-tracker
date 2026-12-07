import { Types } from "mongoose";
import { Category } from "@/models/Category";
import { DEFAULT_CATEGORIES } from "@/lib/constants";

let seeded = false;

/** Seeds the default categories once per database. Safe to call on every request. */
export async function ensureDefaultCategories() {
  if (seeded) return;
  const count = await Category.countDocuments({ isDefault: true });
  if (count < DEFAULT_CATEGORIES.length) {
    await Category.bulkWrite(
      DEFAULT_CATEGORIES.map((c) => ({
        updateOne: {
          filter: { projectId: null, name: c.name },
          update: { $setOnInsert: { ...c, projectId: null, isDefault: true } },
          upsert: true,
        },
      })),
    );
  }
  seeded = true;
}

export async function categoriesForProject(projectId: string | Types.ObjectId) {
  await ensureDefaultCategories();
  return Category.find({ $or: [{ projectId: null }, { projectId }] })
    .sort({ isDefault: -1, name: 1 })
    .lean();
}

export async function categoryBelongsToProject(categoryId: string, projectId: string | Types.ObjectId) {
  const c = await Category.findOne({ _id: categoryId, $or: [{ projectId: null }, { projectId }] }).lean();
  return Boolean(c);
}
