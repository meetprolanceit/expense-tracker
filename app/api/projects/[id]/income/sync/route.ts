import { ZodError } from "zod";
import { ApiError, handler, json, limitWrites, readJson, requireMember } from "@/lib/api";
import { syncBatchSchema } from "@/lib/validations/expense";
import { incomeCreateSchema } from "@/lib/validations/income";
import { createIncome } from "@/lib/services/income";

type Ctx = { params: Promise<{ id: string }> };

/** Batch upload of income entries saved offline; upserted by clientId, so retries never duplicate. */
export const POST = handler(async (req: Request, { params }: Ctx) => {
  const { id } = await params;
  const { project, user } = await requireMember(id, "createIncome");
  limitWrites(user.id, "sync", 30);
  const { expenses: items } = syncBatchSchema.parse(await readJson(req));
  const results: { clientId: string; status: "created" | "exists" | "invalid" | "error"; id?: string; error?: string }[] = [];
  for (const raw of items) {
    const clientId = String((raw as { clientId?: unknown })?.clientId ?? "");
    try {
      const { income, created } = await createIncome(project, user.id, incomeCreateSchema.parse(raw));
      results.push({ clientId, status: created ? "created" : "exists", id: String(income._id) });
    } catch (e) {
      if (e instanceof ZodError) results.push({ clientId, status: "invalid", error: e.issues[0]?.message });
      else if (e instanceof ApiError && e.status < 500) results.push({ clientId, status: "invalid", error: e.message });
      else results.push({ clientId, status: "error", error: "Server error" });
    }
  }
  return json({ results });
});
