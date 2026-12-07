import { ZodError } from "zod";
import { ApiError, handler, json, limitWrites, readJson, requireMember } from "@/lib/api";
import { expenseCreateSchema, syncBatchSchema } from "@/lib/validations/expense";
import { createExpense } from "@/lib/services/expenses";

type Ctx = { params: Promise<{ id: string }> };

/**
 * Batch upload of expenses saved offline. Each item is upserted by clientId, so sending the
 * same batch twice (e.g. the connection dropped before the response arrived) never duplicates.
 * Returns a per-item result so the device can drop synced items and keep failed ones.
 */
export const POST = handler(async (req: Request, { params }: Ctx) => {
  const { id } = await params;
  const { project, user } = await requireMember(id, "createExpense");
  limitWrites(user.id, "sync", 30);
  const { expenses } = syncBatchSchema.parse(await readJson(req));

  const results: { clientId: string; status: "created" | "exists" | "invalid" | "error"; id?: string; error?: string }[] = [];
  for (const raw of expenses) {
    const clientId = String((raw as { clientId?: unknown })?.clientId ?? "");
    try {
      const data = expenseCreateSchema.parse(raw);
      const { expense, created } = await createExpense(project, user.id, data);
      results.push({ clientId, status: created ? "created" : "exists", id: String(expense._id) });
    } catch (e) {
      if (e instanceof ZodError) results.push({ clientId, status: "invalid", error: e.issues[0]?.message });
      else if (e instanceof ApiError && e.status < 500) results.push({ clientId, status: "invalid", error: e.message });
      else results.push({ clientId, status: "error", error: "Server error" });
    }
  }
  return json({ results });
});
