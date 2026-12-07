import { isValidObjectId, Types } from "mongoose";
import { fail, handler, json, limitWrites, readJson, requireMember } from "@/lib/api";
import { logActivity } from "@/lib/activity";
import { vendorUpdateSchema } from "@/lib/validations/vendor";
import { Vendor } from "@/models/Vendor";
import { Expense } from "@/models/Expense";

type Ctx = { params: Promise<{ id: string; vid: string }> };

async function load(projectId: Types.ObjectId, vid: string) {
  if (!isValidObjectId(vid)) fail(404, "Vendor not found");
  const v = await Vendor.findOne({ _id: vid, projectId, isDeleted: false });
  if (!v) fail(404, "Vendor not found");
  return v!;
}

/** Vendor with full payment history. */
export const GET = handler(async (_req: Request, { params }: Ctx) => {
  const { id, vid } = await params;
  const { project } = await requireMember(id);
  const vendor = await load(project._id, vid);
  const expenses = await Expense.find({ projectId: project._id, vendorId: vendor._id, isDeleted: false })
    .sort({ date: -1 })
    .lean();
  const total = expenses.reduce((a, e) => a + e.amount, 0);
  const paid = expenses.reduce((a, e) => a + e.paidAmount, 0);
  return json({
    vendor: { ...vendor.toObject(), _id: String(vendor._id) },
    total,
    paid,
    pending: total - paid,
    expenses: expenses.map((e) => ({ ...e, _id: String(e._id) })),
  });
});

export const PATCH = handler(async (req: Request, { params }: Ctx) => {
  const { id, vid } = await params;
  const { project, user } = await requireMember(id, "manageVendors");
  limitWrites(user.id);
  const vendor = await load(project._id, vid);
  vendor.set(vendorUpdateSchema.parse(await readJson(req)));
  await vendor.save();
  return json({ ...vendor.toObject(), _id: String(vendor._id) });
});

/** Soft delete. Past expenses keep their link, so history and totals stay correct. */
export const DELETE = handler(async (_req: Request, { params }: Ctx) => {
  const { id, vid } = await params;
  const { project, user } = await requireMember(id, "deleteVendor");
  const vendor = await load(project._id, vid);
  vendor.isDeleted = true;
  await vendor.save();
  await logActivity({ projectId: project._id, userId: user.id, action: "deleted", entity: "vendor", entityId: vendor._id, meta: { label: vendor.name } });
  return json({ ok: true });
});
