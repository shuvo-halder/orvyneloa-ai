import { and, desc, eq, gte, lte } from "drizzle-orm";

import { errorResponse, handleApiError, jsonResponse, requireApiUser } from "@/lib/api/http";
import { getDb } from "@/lib/db/client";
import { summarizeUsage } from "@/lib/db/repositories/usage";
import { usageLogs } from "@/lib/db/schema";
import { resolveUsageWindow, usageQuerySchema } from "@/lib/validation/settings";

/**
 * GET /api/usage — owner usage evidence (MN-P04-009, MN-P06-005).
 * Bounded window (default 30d, max 90d) with provider/status filters.
 * Reported and estimated tokens are always separate; no quota
 * balances are inferred or fabricated.
 */
export async function GET(request: Request) {
  try {
    const user = await requireApiUser();
    if (!user) return errorResponse("UNAUTHENTICATED", "Authentication required.", 401);

    const query = usageQuerySchema.parse(
      Object.fromEntries(new URL(request.url).searchParams.entries()),
    );
    const { from, to } = resolveUsageWindow({ from: query.from, to: query.to });

    const db = getDb();
    const filter = {
      from,
      to,
      providerSlug: query.providerSlug,
      status: query.status,
    };

    const conditions = [
      eq(usageLogs.userId, user.id),
      gte(usageLogs.createdAt, from),
      lte(usageLogs.createdAt, to),
    ];
    if (query.providerSlug) conditions.push(eq(usageLogs.providerSlug, query.providerSlug));
    if (query.status) conditions.push(eq(usageLogs.status, query.status));

    const [summary, recent] = await Promise.all([
      summarizeUsage(db, user.id, filter),
      db
        .select()
        .from(usageLogs)
        .where(and(...conditions))
        .orderBy(desc(usageLogs.createdAt))
        .limit(query.limit),
    ]);

    return jsonResponse({
      window: { from: from.toISOString(), to: to.toISOString() },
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
        quotaMetadata: row.quotaMetadata,
        createdAt: row.createdAt.toISOString(),
      })),
    });
  } catch (error) {
    return handleApiError(error);
  }
}
