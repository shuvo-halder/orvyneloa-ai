import { desc, eq } from "drizzle-orm";

import { errorResponse, handleApiError, jsonResponse, requireApiUser } from "@/lib/api/http";
import { getDb } from "@/lib/db/client";
import { summarizeUsage } from "@/lib/db/repositories/usage";
import { usageLogs } from "@/lib/db/schema";

/**
 * GET /api/usage — owner usage evidence (MN-P04-009).
 * Reported and estimated tokens are always separate; no quota
 * balances are inferred or fabricated.
 */
export async function GET() {
  try {
    const user = await requireApiUser();
    if (!user) return errorResponse("UNAUTHENTICATED", "Authentication required.", 401);

    const db = getDb();
    const [summary, recent] = await Promise.all([
      summarizeUsage(db, user.id),
      db
        .select()
        .from(usageLogs)
        .where(eq(usageLogs.userId, user.id))
        .orderBy(desc(usageLogs.createdAt))
        .limit(50),
    ]);

    return jsonResponse({
      summary,
      recent: recent.map((row) => ({
        id: row.id,
        providerSlug: row.providerSlug,
        modelKey: row.modelKey,
        status: row.status,
        errorCategory: row.errorCategory,
        inputTokensReported: row.inputTokensReported,
        outputTokensReported: row.outputTokensReported,
        inputTokensEstimated: row.inputTokensEstimated,
        outputTokensEstimated: row.outputTokensEstimated,
        latencyMs: row.latencyMs,
        createdAt: row.createdAt.toISOString(),
      })),
    });
  } catch (error) {
    return handleApiError(error);
  }
}
