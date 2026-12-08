import { handler, requireMember } from "@/lib/api";
import { expenseFilterSchema } from "@/lib/validations/expense";
import { buildIncomeReport, buildReport } from "@/lib/services/report";
import { reportToXlsx } from "@/lib/export/excel";
import { reportToPdf } from "@/lib/export/pdf";

export const runtime = "nodejs";

type Ctx = { params: Promise<{ id: string }> };

/** GET /api/projects/:id/export?format=xlsx|pdf&<same filters as the expense list> */
export const GET = handler(async (req: Request, { params }: Ctx) => {
  const { id } = await params;
  const { project } = await requireMember(id);
  const sp = Object.fromEntries(new URL(req.url).searchParams);
  const format = sp.format === "pdf" ? "pdf" : "xlsx";
  delete sp.format;
  const filters = expenseFilterSchema.parse(sp);
  const report = await buildReport(project, filters);
  // Money received is added when the report is only limited by dates; an expense-only filter
  // (category, vendor…) would make the income section misleading next to it.
  const expenseOnly = ["categoryId", "phase", "paidBy", "vendorId", "paymentMode", "status", "q"].some((k) => sp[k]);
  if (!expenseOnly) report.income = await buildIncomeReport(project, { from: filters.from, to: filters.to });

  const safeName = project.name.replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "") || "house";
  const stamp = new Date().toISOString().slice(0, 10);
  const body = format === "pdf" ? await reportToPdf(report) : await reportToXlsx(report);
  return new Response(new Uint8Array(body), {
    headers: {
      "Content-Type":
        format === "pdf" ? "application/pdf" : "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${safeName}-expenses-${stamp}.${format}"`,
      "Cache-Control": "no-store",
    },
  });
});
