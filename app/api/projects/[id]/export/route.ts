import { handler, requireMember } from "@/lib/api";
import { expenseFilterSchema } from "@/lib/validations/expense";
import { buildReport } from "@/lib/services/report";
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
  const report = await buildReport(project, expenseFilterSchema.parse(sp));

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
