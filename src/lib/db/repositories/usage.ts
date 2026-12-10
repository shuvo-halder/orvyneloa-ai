import { and, desc, eq, gte, lte } from "drizzle-orm";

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

  const rows = await db
    .select()
    .from(usageLogs)
    .where(and(...conditions))
    .orderBy(desc(usageLogs.createdAt))
    .limit(500);

  const byKey = new Map<string, UsageSummary>();
  for (const row of rows) {
    const key = `${row.providerSlug ?? "?"}|${row.modelKey ?? "?"}`;
    const summary = byKey.get(key) ?? {
      providerSlug: row.providerSlug,
      modelKey: row.modelKey,
      requestCount: 0,
      inputTokensReported: 0,
      outputTokensReported: 0,
      inputTokensEstimated: 0,
      outputTokensEstimated: 0,
      failedCount: 0,
    };
    summary.requestCount += 1;
    summary.inputTokensReported += row.inputTokensReported ?? 0;
    summary.outputTokensReported += row.outputTokensReported ?? 0;
    summary.inputTokensEstimated += row.inputTokensEstimated ?? 0;
    summary.outputTokensEstimated += row.outputTokensEstimated ?? 0;
    if (row.status === "failed") summary.failedCount += 1;
    byKey.set(key, summary);
  }

  return [...byKey.values()];
}
