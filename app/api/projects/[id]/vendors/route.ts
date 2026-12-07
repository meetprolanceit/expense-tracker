import { fail, handler, json, limitWrites, readJson, requireMember } from "@/lib/api";
import { logActivity } from "@/lib/activity";
import { vendorCreateSchema } from "@/lib/validations/vendor";
import { Vendor } from "@/models/Vendor";
import { Expense } from "@/models/Expense";

type Ctx = { params: Promise<{ id: string }> };

/** Vendors with total, paid and pending amounts. */
export const GET = handler(async (_req: Request, { params }: Ctx) => {
  const { id } = await params;
  const { project } = await requireMember(id);
  const [vendors, totals] = await Promise.all([
    Vendor.find({ projectId: project._id, isDeleted: false }).sort({ name: 1 }).lean(),
    Expense.aggregate([
      { $match: { projectId: project._id, isDeleted: false, vendorId: { $ne: null } } },
      {
        $group: {
          _id: "$vendorId",
          amount: { $sum: "$amount" },
          paid: { $sum: "$paidAmount" },
          count: { $sum: 1 },
          lastDate: { $max: "$date" },
        },
      },
    ]),
  ]);
  const map = new Map(totals.map((t) => [String(t._id), t]));
  return json(
    vendors.map((v) => {
      const t = map.get(String(v._id));
      return {
        ...v,
        _id: String(v._id),
        total: t?.amount ?? 0,
        paid: t?.paid ?? 0,
        pending: (t?.amount ?? 0) - (t?.paid ?? 0),
        count: t?.count ?? 0,
        lastDate: t?.lastDate ?? null,
      };
    }),
  );
});

export const POST = handler(async (req: Request, { params }: Ctx) => {
  const { id } = await params;
  const { project, user } = await requireMember(id, "manageVendors");
  limitWrites(user.id);
  const data = vendorCreateSchema.parse(await readJson(req));
  const dup = await Vendor.findOne({
    projectId: project._id,
    isDeleted: false,
    name: new RegExp(`^${data.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, "i"),
  });
  if (dup) fail(409, "A vendor with this name already exists");
  const vendor = await Vendor.create({ ...data, projectId: project._id });
  await logActivity({ projectId: project._id, userId: user.id, action: "created", entity: "vendor", entityId: vendor._id, meta: { label: vendor.name } });
  return json({ ...vendor.toObject(), _id: String(vendor._id), total: 0, paid: 0, pending: 0, count: 0 }, { status: 201 });
});
