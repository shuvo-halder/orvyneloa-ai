import { and, desc, eq, ilike, isNotNull, isNull, or, sql, type SQL } from "drizzle-orm";

import type { Db } from "@/lib/db/client";
import { aiModels, conversations, messages } from "@/lib/db/schema";
import {
  ActiveStreamConflictError,
  hasActiveStreamingAssistant,
} from "@/lib/db/repositories/messages";
import type {
  CreateConversationInput,
  UpdateConversationInput,
} from "@/lib/validation/conversations";

/**
 * Conversation repository (MN-P02-006).
 *
 * Every query is scoped by the authenticated user's id — ownership is
 * enforced in the data layer, not only in route handlers (ADR-008).
 * Model-eligibility policy beyond existence (free-only, consent,
 * capabilities) belongs to the AI gateway in Phase 04.
 */

export type ConversationRow = typeof conversations.$inferSelect;

export class ConversationValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ConversationValidationError";
  }
}

export interface SerializedConversation {
  id: string;
  title: string;
  selectedModelId: string | null;
  systemPrompt: string | null;
  isPinned: boolean;
  archivedAt: string | null;
  lastMessageAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export function serializeConversation(row: ConversationRow): SerializedConversation {
  return {
    id: row.id,
    title: row.title,
    selectedModelId: row.selectedModelId,
    systemPrompt: row.systemPrompt,
    isPinned: row.isPinned,
    archivedAt: row.archivedAt?.toISOString() ?? null,
    lastMessageAt: row.lastMessageAt?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

function escapeLikePattern(value: string): string {
  return value.replace(/[\\%_]/g, (char) => `\\${char}`);
}

export interface ListConversationsOptions {
  archived?: boolean;
  query?: string;
  limit?: number;
  offset?: number;
}

export async function listConversations(
  db: Db,
  userId: string,
  options: ListConversationsOptions = {},
): Promise<{ items: ConversationRow[]; nextOffset: number | null }> {
  const limit = options.limit ?? 20;
  const offset = options.offset ?? 0;

  const conditions: SQL[] = [
    eq(conversations.userId, userId),
    options.archived ? isNotNull(conversations.archivedAt) : isNull(conversations.archivedAt),
  ];

  if (options.query) {
    // Full-text message-content search (ADR-012). The query value is
    // bound as a parameter by Drizzle; table/column names are literals.
    const searchCondition = or(
      ilike(conversations.title, `%${escapeLikePattern(options.query)}%`),
      sql`exists (select 1 from ${messages} where ${messages.conversationId} = ${conversations.id} and ${messages.searchVector} @@ websearch_to_tsquery('simple', ${options.query}))`,
    );
    if (searchCondition) {
      conditions.push(searchCondition);
    }
  }

  const items = await db
    .select()
    .from(conversations)
    .where(and(...conditions))
    .orderBy(desc(conversations.isPinned), desc(conversations.updatedAt), desc(conversations.id))
    .limit(limit + 1)
    .offset(offset);

  const hasMore = items.length > limit;
  return {
    items: hasMore ? items.slice(0, limit) : items,
    nextOffset: hasMore ? offset + limit : null,
  };
}

export async function getOwnedConversation(
  db: Db,
  userId: string,
  conversationId: string,
): Promise<ConversationRow | null> {
  const [row] = await db
    .select()
    .from(conversations)
    .where(and(eq(conversations.id, conversationId), eq(conversations.userId, userId)))
    .limit(1);

  return row ?? null;
}

async function assertModelExists(db: Db, modelId: string): Promise<void> {
  const [model] = await db
    .select({ id: aiModels.id })
    .from(aiModels)
    .where(eq(aiModels.id, modelId))
    .limit(1);

  if (!model) {
    throw new ConversationValidationError("Selected model does not exist.");
  }
}

export async function createConversation(
  db: Db,
  userId: string,
  input: CreateConversationInput,
): Promise<ConversationRow> {
  if (input.modelId) {
    await assertModelExists(db, input.modelId);
  }

  const [row] = await db
    .insert(conversations)
    .values({
      userId,
      title: input.title ?? "New chat",
      selectedModelId: input.modelId ?? null,
      systemPrompt: input.systemPrompt ?? null,
    })
    .returning();

  return row as ConversationRow;
}

export async function updateConversation(
  db: Db,
  userId: string,
  conversationId: string,
  input: UpdateConversationInput,
): Promise<ConversationRow | null> {
  if (input.selectedModelId) {
    await assertModelExists(db, input.selectedModelId);
  }

  const now = new Date();
  const patch: Partial<ConversationRow> = {};

  if (input.title !== undefined) patch.title = input.title;
  if (input.selectedModelId !== undefined) patch.selectedModelId = input.selectedModelId;
  if (input.systemPrompt !== undefined) patch.systemPrompt = input.systemPrompt;
  if (input.isPinned !== undefined) {
    patch.isPinned = input.isPinned;
    patch.pinnedAt = input.isPinned ? now : null;
  }
  if (input.archived !== undefined) {
    patch.archivedAt = input.archived ? now : null;
  }

  const [row] = await db
    .update(conversations)
    .set(patch)
    .where(and(eq(conversations.id, conversationId), eq(conversations.userId, userId)))
    .returning();

  return row ?? null;
}

/**
 * Manual context reset (MN-P05-002): clears the active leaf so the
 * next turn starts a fresh branch. Stored history is never deleted.
 */
export async function resetConversationContext(
  db: Db,
  userId: string,
  conversationId: string,
): Promise<ConversationRow | null> {
  // Issue #50: resetting context mid-stream would be undone by the
  // in-flight finalize; refuse while a stream is active. Ownership
  // is checked first so foreign ids still return null (404).
  const owned = await getOwnedConversation(db, userId, conversationId);
  if (!owned) return null;
  if (await hasActiveStreamingAssistant(db, conversationId)) {
    throw new ActiveStreamConflictError();
  }
  const [row] = await db
    .update(conversations)
    .set({ activeLeafMessageId: null, updatedAt: new Date() })
    .where(and(eq(conversations.id, conversationId), eq(conversations.userId, userId)))
    .returning();

  return row ?? null;
}

export async function deleteConversation(
  db: Db,
  userId: string,
  conversationId: string,
): Promise<boolean> {
  const deleted = await db
    .delete(conversations)
    .where(and(eq(conversations.id, conversationId), eq(conversations.userId, userId)))
    .returning({ id: conversations.id });

  return deleted.length > 0;
}
