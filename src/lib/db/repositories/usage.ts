import { and, eq, gte, lte, sql } from "drizzle-orm";

import type { Db } from "@/lib/db/client";
import { usageLogs } from "@/lib/db/schema";

/**
 * Usage log repository (MN-P04-009). Records only evidence: reported
 * token counts come from the provider event; estimated counts are
 * stored separately and never presented as reported. No quota
 * balances are invented.
 */

export type UsageStatus = typeof usageLogs.$inferInsert.status;

export interface InsertUsageLogInput {
  userId: string;
  conversationId?: string | null;
  messageId?: string | null;
  requestId: string;
  providerId?: string | null;
  modelId?: string | null;
  providerSlug: string | null;
  modelKey: string | null;
  status: UsageStatus;
  errorCategory?: string | null;
  inputTokensReported?: number | null;
  outputTokensReported?: number | null;
  inputTokensEstimated?: number | null;
  outputTokensEstimated?: number | null;
  latencyMs?: number | null;
  quotaMetadata?: Record<string, unknown> | null;
}

export async function insertUsageLog(db: Db, input: InsertUsageLogInput): Promise<void> {
  await db.insert(usageLogs).values({
    userId: input.userId,
    conversationId: input.conversationId ?? null,
    messageId: input.messageId ?? null,
    requestId: input.requestId,
    providerId: input.providerId ?? null,
    modelId: input.modelId ?? null,
    providerSlug: input.providerSlug,
    modelKey: input.modelKey,
    status: input.status,
    errorCategory: input.errorCategory ?? null,
    inputTokensReported: input.inputTokensReported ?? null,
    outputTokensReported: input.outputTokensReported ?? null,
    inputTokensEstimated: input.inputTokensEstimated ?? null,
    outputTokensEstimated: input.outputTokensEstimated ?? null,
    latencyMs: input.latencyMs ?? null,
    quotaMetadata: input.quotaMetadata ?? null,
  });
}

/**
 * Insert a usage-log row, surfacing failures server-side instead of
 * swallowing them (issue #21). Evidence loss must be visible in the
 * server log (error name only, never payloads) even though it must
 * not fail the user-facing request. Returns true when recorded.
 */
export async function recordUsageLog(db: Db, input: InsertUsageLogInput): Promise<boolean> {
  try {
    await insertUsageLog(db, input);
    return true;
  } catch (error) {
    console.error("Usage log insert failed", error instanceof Error ? error.name : "unknown");
    return false;
  }
}

export interface UsageSummary {
  providerSlug: string | null;
  modelKey: string | null;
  requestCount: number;
  inputTokensReported: number;
  outputTokensReported: number;
  inputTokensEstimated: number;
  outputTokensEstimated: number;
  failedCount: number;
}

export interface UsageFilter {
  from?: Date;
  to?: Date;
  providerSlug?: string;
  status?: UsageStatus;
}

export async function summarizeUsage(
  db: Db,
  userId: string,
  filter: UsageFilter = {},
): Promise<UsageSummary[]> {
  const conditions = [eq(usageLogs.userId, userId)];
  if (filter.from) conditions.push(gte(usageLogs.createdAt, filter.from));
  if (filter.to) conditions.push(lte(usageLogs.createdAt, filter.to));
  if (filter.providerSlug) conditions.push(eq(usageLogs.providerSlug, filter.providerSlug));
  if (filter.status) conditions.push(eq(usageLogs.status, filter.status));

  // Aggregate in SQL over ALL matching rows (issue #21): the previous
  // "latest 500 rows then sum in memory" silently produced wrong
  // totals beyond 500 requests. Sums/counts are cast to float8 so the
  // driver returns JS numbers (bigint sums would arrive as strings);
  // integer precision is exact well beyond any single-user volume.
  const rows = await db
    .select({
      providerSlug: usageLogs.providerSlug,
      modelKey: usageLogs.modelKey,
      requestCount: sql<number>`count(*)::float8`,
      inputTokensReported: sql<number>`coalesce(sum(${usageLogs.inputTokensReported}), 0)::float8`,
      outputTokensReported: sql<number>`coalesce(sum(${usageLogs.outputTokensReported}), 0)::float8`,
      inputTokensEstimated: sql<number>`coalesce(sum(${usageLogs.inputTokensEstimated}), 0)::float8`,
      outputTokensEstimated: sql<number>`coalesce(sum(${usageLogs.outputTokensEstimated}), 0)::float8`,
      failedCount: sql<number>`count(*) filter (where ${usageLogs.status} = 'failed')::float8`,
    })
    .from(usageLogs)
    .where(and(...conditions))
    .groupBy(usageLogs.providerSlug, usageLogs.modelKey)
    .orderBy(sql`max(${usageLogs.createdAt}) desc`);

  return rows.map((row) => ({
    providerSlug: row.providerSlug,
    modelKey: row.modelKey,
    requestCount: Number(row.requestCount),
    inputTokensReported: Number(row.inputTokensReported),
    outputTokensReported: Number(row.outputTokensReported),
    inputTokensEstimated: Number(row.inputTokensEstimated),
    outputTokensEstimated: Number(row.outputTokensEstimated),
    failedCount: Number(row.failedCount),
  }));
}
