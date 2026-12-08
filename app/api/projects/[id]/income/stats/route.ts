import { handler, json, requireMember } from "@/lib/api";
import { buildIncomeQuery, computeIncomeStats } from "@/lib/services/income";
import { incomeFilterSchema } from "@/lib/validations/income";

type Ctx = { params: Promise<{ id: string }> };

/** Income totals: by source (people-wise), by type, loans sanctioned vs disbursed, balance in hand. */
export const GET = handler(async (req: Request, { params }: Ctx) => {
  const { id } = await params;
  const { project } = await requireMember(id);
  const sp = Object.fromEntries(new URL(req.url).searchParams);
  const match = Object.keys(sp).length ? await buildIncomeQuery(project._id, incomeFilterSchema.parse(sp)) : undefined;
  return json(await computeIncomeStats(project, match));
});
