import { and, desc, eq } from "drizzle-orm";

import { ResourceNotFoundError } from "@/lib/auth/guards";
import type { Db } from "@/lib/db/client";
import { conversations, conversationSummaries } from "@/lib/db/schema";

/**
 * Conversation summary repository (MN-P05-003). Summaries are an
 * optional context aid only — original messages are never modified
 * or deleted by summarization.
 */

export type SummaryRow = typeof conversationSummaries.$inferSelect;

export async function insertSummary(
  db: Db,
  userId: string,
  input: {
    conversationId: string;
    coversFromMessageId: string | null;
    coversToMessageId: string | null;
    content: string;
    tokenCountEstimated: number;
  },
): Promise<SummaryRow> {
  const [owned] = await db
    .select({ id: conversations.id })
    .from(conversations)
    .where(eq(conversations.id, input.conversationId))
    .limit(1);
  // Ownership: verify the conversation belongs to the user via join-free
  // lookup on the conversations table (import cycle avoided by query).
  const [conversation] = await db
    .select({ userId: conversations.userId })
    .from(conversations)
    .where(eq(conversations.id, input.conversationId))
    .limit(1);
  if (!owned || !conversation || conversation.userId !== userId) {
    throw new ResourceNotFoundError();
  }

  const [row] = await db
    .insert(conversationSummaries)
    .values({
      conversationId: input.conversationId,
      coversFromMessageId: input.coversFromMessageId,
      coversToMessageId: input.coversToMessageId,
      content: input.content,
      tokenCountEstimated: input.tokenCountEstimated,
    })
    .returning();

  return row as SummaryRow;
}

export async function getLatestSummary(
  db: Db,
  userId: string,
  conversationId: string,
): Promise<SummaryRow | null> {
  const [row] = await db
    .select({ summary: conversationSummaries })
    .from(conversationSummaries)
    .innerJoin(conversations, eq(conversationSummaries.conversationId, conversations.id))
    .where(and(eq(conversations.id, conversationId), eq(conversations.userId, userId)))
    .orderBy(desc(conversationSummaries.createdAt))
    .limit(1);

  return row?.summary ?? null;
}
