import { and, asc, desc, eq, gt, inArray, isNull, lt, or, sql, type SQL } from "drizzle-orm";

import { ResourceNotFoundError } from "@/lib/auth/guards";
import type { Db } from "@/lib/db/client";
import { conversations, messages } from "@/lib/db/schema";

/**
 * Message repository (MN-P02-007).
 *
 * Messages form a self-referencing tree per conversation (ADR-006).
 * Every operation verifies conversation ownership through the
 * conversations table. Streaming lifecycle orchestration lives in
 * Phase 04; this module provides persistence primitives and the
 * status-transition rules they must obey.
 */

export type MessageRow = typeof messages.$inferSelect;

/** Issue #50: a pending/streaming assistant already exists. */
export class ActiveStreamConflictError extends Error {
  constructor() {
    super("Another response is still generating in this conversation.");
    this.name = "ActiveStreamConflictError";
  }
}

/** True when the error is the one-active-assistant unique index (#50). */
export function isActiveStreamUniqueViolation(error: unknown): boolean {
  const texts: string[] = [];
  let current: unknown = error;
  for (let depth = 0; depth < 3 && current && typeof current === "object"; depth++) {
    const record = current as Record<string, unknown>;
    for (const key of ["constraint", "constraint_name", "message", "detail"]) {
      if (typeof record[key] === "string") texts.push(record[key] as string);
    }
    current = record["cause"];
  }
  return texts.some((t) => t.includes("messages_one_active_assistant_per_conversation"));
}
export type MessageStatus = MessageRow["status"];
export type MessageRole = MessageRow["role"];

export const MESSAGE_STATUS_TRANSITIONS: Record<MessageStatus, readonly MessageStatus[]> = {
  pending: ["streaming", "failed", "cancelled"],
  streaming: ["completed", "interrupted", "failed", "cancelled"],
  completed: [],
  interrupted: [],
  failed: [],
  cancelled: [],
};

export function canTransitionMessageStatus(from: MessageStatus, to: MessageStatus): boolean {
  return MESSAGE_STATUS_TRANSITIONS[from].includes(to);
}

export function isTerminalMessageStatus(status: MessageStatus): boolean {
  return (
    status === "completed" ||
    status === "interrupted" ||
    status === "failed" ||
    status === "cancelled"
  );
}

export function assertMessageStatusTransition(from: MessageStatus, to: MessageStatus): void {
  if (!canTransitionMessageStatus(from, to)) {
    throw new Error(`Invalid message status transition: ${from} -> ${to}.`);
  }
}

export interface SerializedMessage {
  id: string;
  conversationId: string;
  parentMessageId: string | null;
  role: MessageRole;
  content: string;
  status: MessageStatus;
  providerId: string | null;
  modelId: string | null;
  providerSlug: string | null;
  modelKey: string | null;
  inputTokensReported: number | null;
  outputTokensReported: number | null;
  inputTokensEstimated: number | null;
  outputTokensEstimated: number | null;
  errorCategory: string | null;
  createdAt: string;
  updatedAt: string;
  completedAt: string | null;
}

export function serializeMessage(row: MessageRow): SerializedMessage {
  return {
    id: row.id,
    conversationId: row.conversationId,
    parentMessageId: row.parentMessageId,
    role: row.role,
    content: row.content,
    status: row.status,
    providerId: row.providerId,
    modelId: row.modelId,
    providerSlug: row.providerSlug,
    modelKey: row.modelKey,
    inputTokensReported: row.inputTokensReported,
    outputTokensReported: row.outputTokensReported,
    inputTokensEstimated: row.inputTokensEstimated,
    outputTokensEstimated: row.outputTokensEstimated,
    errorCategory: row.errorCategory,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    completedAt: row.completedAt?.toISOString() ?? null,
  };
}

async function assertOwnedConversation(
  db: Db,
  userId: string,
  conversationId: string,
): Promise<void> {
  const [conversation] = await db
    .select({ id: conversations.id })
    .from(conversations)
    .where(and(eq(conversations.id, conversationId), eq(conversations.userId, userId)))
    .limit(1);

  if (!conversation) {
    throw new ResourceNotFoundError();
  }
}

async function assertParentInConversation(
  db: Db,
  conversationId: string,
  parentMessageId: string | null,
): Promise<void> {
  if (!parentMessageId) return;

  const [parent] = await db
    .select({ id: messages.id, conversationId: messages.conversationId })
    .from(messages)
    .where(eq(messages.id, parentMessageId))
    .limit(1);

  if (!parent || parent.conversationId !== conversationId) {
    throw new ResourceNotFoundError();
  }
}

type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];

/**
 * Issue #55: lock the conversation row inside a transaction so the
 * message write + leaf advancement commit or roll back together and
 * concurrent leaf writers serialize instead of corrupting the branch.
 */
async function lockOwnedConversation(
  tx: Tx,
  userId: string,
  conversationId: string,
): Promise<{ activeLeafMessageId: string | null }> {
  const [conversation] = await tx
    .select({ activeLeafMessageId: conversations.activeLeafMessageId })
    .from(conversations)
    .where(and(eq(conversations.id, conversationId), eq(conversations.userId, userId)))
    .limit(1)
    .for("update");
  if (!conversation) throw new ResourceNotFoundError();
  return conversation;
}

/** Conditional leaf advancement: only from the leaf seen under lock. */
async function advanceLeaf(
  tx: Tx,
  conversationId: string,
  expectedLeaf: string | null,
  messageId: string,
  now: Date,
): Promise<void> {
  const updated = await tx
    .update(conversations)
    .set({ lastMessageAt: now, activeLeafMessageId: messageId })
    .where(
      and(
        eq(conversations.id, conversationId),
        expectedLeaf === null
          ? isNull(conversations.activeLeafMessageId)
          : eq(conversations.activeLeafMessageId, expectedLeaf),
      ),
    )
    .returning({ id: conversations.id });
  if (updated.length === 0) {
    throw new Error("Active leaf changed concurrently; transaction rolled back.");
  }
}

export interface CreateUserMessageInput {
  conversationId: string;
  content: string;
  parentMessageId?: string | null;
  idempotencyKey?: string | null;
}

export async function createUserMessage(
  db: Db,
  userId: string,
  input: CreateUserMessageInput,
): Promise<MessageRow> {
  const now = new Date();
  return db.transaction(async (tx) => {
    const conversation = await lockOwnedConversation(tx, userId, input.conversationId);
    await assertParentInConversation(
      tx as unknown as Db,
      input.conversationId,
      input.parentMessageId ?? null,
    );
    const [row] = await tx
      .insert(messages)
      .values({
        conversationId: input.conversationId,
        parentMessageId: input.parentMessageId ?? null,
        role: "user",
        content: input.content,
        status: "completed",
        completedAt: now,
        idempotencyKey: input.idempotencyKey ?? null,
      })
      .returning();
    await advanceLeaf(
      tx,
      input.conversationId,
      conversation.activeLeafMessageId,
      (row as MessageRow).id,
      now,
    );
    return row as MessageRow;
  });
}

export interface CreateAssistantMessageInput {
  conversationId: string;
  parentMessageId?: string | null;
  providerId?: string | null;
  modelId?: string | null;
  providerSlug?: string | null;
  modelKey?: string | null;
  idempotencyKey?: string | null;
}

export async function createAssistantMessage(
  db: Db,
  userId: string,
  input: CreateAssistantMessageInput,
): Promise<MessageRow> {
  await assertOwnedConversation(db, userId, input.conversationId);
  await assertParentInConversation(db, input.conversationId, input.parentMessageId ?? null);

  let row: MessageRow | undefined;
  try {
    [row] = await db
      .insert(messages)
      .values({
        conversationId: input.conversationId,
        parentMessageId: input.parentMessageId ?? null,
        role: "assistant",
        content: "",
        status: "pending",
        providerId: input.providerId ?? null,
        modelId: input.modelId ?? null,
        providerSlug: input.providerSlug ?? null,
        modelKey: input.modelKey ?? null,
        idempotencyKey: input.idempotencyKey ?? null,
      })
      .returning();
  } catch (error) {
    // Issue #50: lost the concurrent-turn race at the DB index.
    if (isActiveStreamUniqueViolation(error)) throw new ActiveStreamConflictError();
    throw error;
  }

  return row as MessageRow;
}

/** All messages in a conversation, chronological (full tree history). */
/** Issue #73: hard ceiling for full-history reads. */
export const MAX_LIST_MESSAGES = 2000;

export async function listConversationMessages(
  db: Db,
  userId: string,
  conversationId: string,
  limit: number = MAX_LIST_MESSAGES,
): Promise<MessageRow[]> {
  await assertOwnedConversation(db, userId, conversationId);

  return db
    .select()
    .from(messages)
    .where(eq(messages.conversationId, conversationId))
    .orderBy(asc(messages.createdAt), asc(messages.id))
    .limit(Math.min(Math.max(limit, 1), MAX_LIST_MESSAGES));
}

export interface MessagePageCursor {
  createdAt: Date;
  id: string;
}

/**
 * Issue #58: keyset-page a conversation's messages by
 * (createdAt, id) so exports never load the whole tree into memory.
 */
export async function listConversationMessagesPage(
  db: Db,
  userId: string,
  conversationId: string,
  cursor: MessagePageCursor | null,
  limit: number,
): Promise<MessageRow[]> {
  await assertOwnedConversation(db, userId, conversationId);
  const conditions: SQL[] = [eq(messages.conversationId, conversationId)];
  if (cursor) {
    conditions.push(
      or(
        gt(messages.createdAt, cursor.createdAt),
        and(eq(messages.createdAt, cursor.createdAt), gt(messages.id, cursor.id)),
      ) as SQL,
    );
  }
  return db
    .select()
    .from(messages)
    .where(and(...conditions))
    .orderBy(asc(messages.createdAt), asc(messages.id))
    .limit(limit);
}

/**
 * Issue #58: one page of the active branch (root-first) plus total
 * count, via the recursive CTE with LIMIT/OFFSET — bounded memory
 * for Markdown export of very long branches.
 */
export async function getActiveBranchMessagesPage(
  db: Db,
  userId: string,
  conversationId: string,
  offset: number,
  limit: number,
): Promise<{ rows: MessageRow[]; total: number }> {
  const [conversation] = await db
    .select({ activeLeafMessageId: conversations.activeLeafMessageId })
    .from(conversations)
    .where(and(eq(conversations.id, conversationId), eq(conversations.userId, userId)))
    .limit(1);
  if (!conversation) throw new ResourceNotFoundError();
  if (!conversation.activeLeafMessageId) return { rows: [], total: 0 };

  const leafId = conversation.activeLeafMessageId;
  const countResult = await db.execute(sql`
    WITH RECURSIVE path AS (
      SELECT m.id, m.parent_message_id, m.conversation_id
      FROM messages m WHERE m.id = ${leafId}
      UNION ALL
      SELECT parent.id, parent.parent_message_id, parent.conversation_id
      FROM messages parent
      INNER JOIN path ON parent.id = path.parent_message_id
        AND parent.conversation_id = path.conversation_id
    )
    SELECT count(*)::int AS total FROM path
  `);
  const total = Number(
    (countResult as unknown as { rows: { total: number }[] }).rows[0]?.total ?? 0,
  );

  const result = await db.execute(sql`
    WITH RECURSIVE path AS (
      SELECT m.*, 0 AS depth FROM messages m WHERE m.id = ${leafId}
      UNION ALL
      SELECT parent.*, path.depth + 1
      FROM messages parent
      INNER JOIN path ON parent.id = path.parent_message_id
        AND parent.conversation_id = path.conversation_id
    )
    SELECT
      id, conversation_id AS "conversationId",
      parent_message_id AS "parentMessageId",
      role, content, status,
      provider_id AS "providerId", model_id AS "modelId",
      provider_slug AS "providerSlug", model_key AS "modelKey",
      input_tokens_reported AS "inputTokensReported",
      output_tokens_reported AS "outputTokensReported",
      input_tokens_estimated AS "inputTokensEstimated",
      output_tokens_estimated AS "outputTokensEstimated",
      idempotency_key AS "idempotencyKey",
      error_category AS "errorCategory", error_message AS "errorMessage",
      search_vector::text AS "searchVector",
      completed_at AS "completedAt", created_at AS "createdAt",
      updated_at AS "updatedAt"
    FROM path ORDER BY depth DESC LIMIT ${limit} OFFSET ${offset}
  `);
  const rows = (result as unknown as { rows: Record<string, unknown>[] }).rows.map(
    mapMessagePathRow,
  );
  return { rows, total };
}

/**
 * Issue #64: walk leaf -> root in ONE recursive CTE instead of one
 * SELECT per ancestor. Ownership is enforced on the leaf's
 * conversation; the recursion only follows parents in the same
 * conversation. Rows come back root-first (depth descending).
 */
export function mapMessagePathRow(row: Record<string, unknown>): MessageRow {
  const date = (value: unknown): Date | null =>
    value === null || value === undefined
      ? null
      : value instanceof Date
        ? value
        : new Date(String(value));
  return {
    id: String(row.id),
    conversationId: String(row.conversationId),
    parentMessageId: (row.parentMessageId as string | null) ?? null,
    role: row.role as MessageRow["role"],
    content: String(row.content ?? ""),
    status: row.status as MessageRow["status"],
    providerId: (row.providerId as string | null) ?? null,
    modelId: (row.modelId as string | null) ?? null,
    providerSlug: (row.providerSlug as string | null) ?? null,
    modelKey: (row.modelKey as string | null) ?? null,
    inputTokensReported: (row.inputTokensReported as number | null) ?? null,
    outputTokensReported: (row.outputTokensReported as number | null) ?? null,
    inputTokensEstimated: (row.inputTokensEstimated as number | null) ?? null,
    outputTokensEstimated: (row.outputTokensEstimated as number | null) ?? null,
    idempotencyKey: (row.idempotencyKey as string | null) ?? null,
    errorCategory: (row.errorCategory as string | null) ?? null,
    errorMessage: (row.errorMessage as string | null) ?? null,
    searchVector: (row.searchVector as string | null) ?? null,
    completedAt: date(row.completedAt),
    createdAt: date(row.createdAt) as Date,
    updatedAt: date(row.updatedAt) as Date,
  } as MessageRow;
}

export async function getMessagePath(
  db: Db,
  userId: string,
  leafMessageId: string,
): Promise<MessageRow[]> {
  const result = await db.execute(sql`
    WITH RECURSIVE path AS (
      SELECT m.*, 0 AS depth
      FROM messages m
      INNER JOIN conversations c ON c.id = m.conversation_id
      WHERE m.id = ${leafMessageId} AND c.user_id = ${userId}
      UNION ALL
      SELECT parent.*, path.depth + 1
      FROM messages parent
      INNER JOIN path ON parent.id = path.parent_message_id
        AND parent.conversation_id = path.conversation_id
    )
    SELECT
      id,
      conversation_id AS "conversationId",
      parent_message_id AS "parentMessageId",
      role, content, status,
      provider_id AS "providerId",
      model_id AS "modelId",
      provider_slug AS "providerSlug",
      model_key AS "modelKey",
      input_tokens_reported AS "inputTokensReported",
      output_tokens_reported AS "outputTokensReported",
      input_tokens_estimated AS "inputTokensEstimated",
      output_tokens_estimated AS "outputTokensEstimated",
      idempotency_key AS "idempotencyKey",
      error_category AS "errorCategory",
      error_message AS "errorMessage",
      search_vector::text AS "searchVector",
      completed_at AS "completedAt",
      created_at AS "createdAt",
      updated_at AS "updatedAt"
    FROM path
    ORDER BY depth DESC
  `);
  const rows = (result as unknown as { rows: Record<string, unknown>[] }).rows;
  if (!rows || rows.length === 0) {
    throw new ResourceNotFoundError();
  }
  return rows.map(mapMessagePathRow);
}

/** Active branch for a conversation (empty when no leaf is set). */
export async function getActiveBranchMessages(
  db: Db,
  userId: string,
  conversationId: string,
): Promise<MessageRow[]> {
  const [conversation] = await db
    .select({ activeLeafMessageId: conversations.activeLeafMessageId })
    .from(conversations)
    .where(and(eq(conversations.id, conversationId), eq(conversations.userId, userId)))
    .limit(1);

  if (!conversation) {
    throw new ResourceNotFoundError();
  }
  if (!conversation.activeLeafMessageId) {
    return [];
  }

  return getMessagePath(db, userId, conversation.activeLeafMessageId);
}

export async function updateAssistantContent(
  db: Db,
  userId: string,
  messageId: string,
  content: string,
): Promise<MessageRow> {
  const [owned] = await db
    .select({ message: messages })
    .from(messages)
    .innerJoin(conversations, eq(messages.conversationId, conversations.id))
    .where(and(eq(messages.id, messageId), eq(conversations.userId, userId)))
    .limit(1);

  const current = owned?.message;
  if (!current || current.role !== "assistant") {
    throw new ResourceNotFoundError();
  }

  const [row] = await db
    .update(messages)
    .set({ content })
    .where(eq(messages.id, messageId))
    .returning();

  return row as MessageRow;
}

/** Set a conversation's active leaf (branch switching, MN-P05-004). */
export async function setActiveLeafMessage(
  db: Db,
  userId: string,
  conversationId: string,
  leafMessageId: string,
): Promise<MessageRow> {
  await assertOwnedConversation(db, userId, conversationId);
  // Issue #50: switching branch mid-stream would be undone by the
  // in-flight finalize overwriting the leaf.
  if (await hasActiveStreamingAssistant(db, conversationId)) {
    throw new ActiveStreamConflictError();
  }

  const [leaf] = await db.select().from(messages).where(eq(messages.id, leafMessageId)).limit(1);
  if (!leaf || leaf.conversationId !== conversationId) {
    throw new ResourceNotFoundError();
  }

  await db
    .update(conversations)
    .set({ activeLeafMessageId: leafMessageId, updatedAt: new Date() })
    .where(eq(conversations.id, conversationId));

  return leaf;
}

/**
 * Unconditionally restore a conversation's active leaf (issue #50
 * conflict rollback: a losing concurrent turn must not leave the
 * leaf pointing at its orphaned user message).
 */
export async function forceSetActiveLeafMessage(
  db: Db,
  conversationId: string,
  leafMessageId: string | null,
): Promise<void> {
  await db
    .update(conversations)
    .set({ activeLeafMessageId: leafMessageId, updatedAt: new Date() })
    .where(eq(conversations.id, conversationId));
}

/** Load one message owned (via its conversation) by the user. */
export async function getOwnedMessageById(
  db: Db,
  userId: string,
  messageId: string,
): Promise<MessageRow | null> {
  const [owned] = await db
    .select({ message: messages })
    .from(messages)
    .innerJoin(conversations, eq(messages.conversationId, conversations.id))
    .where(and(eq(messages.id, messageId), eq(conversations.userId, userId)))
    .limit(1);

  return owned?.message ?? null;
}

/** True when a pending/streaming assistant exists for the conversation. */
export async function hasActiveStreamingAssistant(
  db: Db,
  conversationId: string,
): Promise<boolean> {
  const [row] = await db
    .select({ id: messages.id })
    .from(messages)
    .where(
      and(
        eq(messages.conversationId, conversationId),
        eq(messages.role, "assistant"),
        inArray(messages.status, ["pending", "streaming"]),
      ),
    )
    .limit(1);
  return Boolean(row);
}

/** Detect a PostgreSQL unique-violation error (SQLSTATE 23505). */
export function isUniqueViolationError(error: unknown): boolean {
  if (typeof error !== "object" || error === null) return false;
  const record = error as Record<string, unknown>;
  if (record["code"] === "23505") return true;
  const message = error instanceof Error ? error.message : "";
  return message.toLowerCase().includes("duplicate key");
}

/** Find a user message by its idempotency key within a conversation. */
export async function findUserMessageByIdempotencyKey(
  db: Db,
  conversationId: string,
  idempotencyKey: string,
): Promise<MessageRow | null> {
  const [row] = await db
    .select()
    .from(messages)
    .where(
      and(eq(messages.conversationId, conversationId), eq(messages.idempotencyKey, idempotencyKey)),
    )
    .limit(1);

  return row ?? null;
}

/**
 * Latest assistant reply for a user message (by parent). Issue #67:
 * after pre-stream fallback the first reply is failed and the
 * fallback sibling completed — idempotent retries must report the
 * latest (active) reply, not the failed first attempt.
 */
export async function findAssistantReplyForUserMessage(
  db: Db,
  userMessageId: string,
): Promise<MessageRow | null> {
  const [row] = await db
    .select()
    .from(messages)
    .where(and(eq(messages.parentMessageId, userMessageId), eq(messages.role, "assistant")))
    .orderBy(desc(messages.createdAt), desc(messages.id))
    .limit(1);

  return row ?? null;
}

/** Transition an assistant message's status with lifecycle enforcement. */
export async function transitionAssistantMessage(
  db: Db,
  userId: string,
  messageId: string,
  to: MessageStatus,
  content?: string,
): Promise<MessageRow> {
  const [owned] = await db
    .select({ message: messages })
    .from(messages)
    .innerJoin(conversations, eq(messages.conversationId, conversations.id))
    .where(and(eq(messages.id, messageId), eq(conversations.userId, userId)))
    .limit(1);

  const current = owned?.message;
  if (!current || current.role !== "assistant") {
    throw new ResourceNotFoundError();
  }

  assertMessageStatusTransition(current.status, to);

  const now = new Date();
  const isTerminal =
    to === "completed" || to === "interrupted" || to === "failed" || to === "cancelled";
  // Issue #55: status CAS + terminal leaf advancement in one
  // transaction, conversation row locked first.
  return db.transaction(async (tx) => {
    const conversation = isTerminal
      ? await lockOwnedConversation(tx, userId, current.conversationId)
      : null;
    const [row] = await tx
      .update(messages)
      .set({
        status: to,
        ...(content !== undefined ? { content } : {}),
        completedAt: to === "completed" ? now : current.completedAt,
        updatedAt: now,
      })
      .where(and(eq(messages.id, messageId), eq(messages.status, current.status)))
      .returning();
    if (!row) {
      throw new Error(
        `Invalid message status transition: ${current.status} -> ${to} (concurrent modification).`,
      );
    }
    if (isTerminal && conversation) {
      await advanceLeaf(
        tx,
        current.conversationId,
        conversation.activeLeafMessageId,
        messageId,
        now,
      );
    }
    return row as MessageRow;
  });
}

/** Terminal status a stale active assistant reconciles to (issue #51). */
export function staleReconcileTargetStatus(status: MessageStatus): "interrupted" | "failed" | null {
  if (status === "streaming") return "interrupted";
  if (status === "pending") return "failed";
  return null;
}

/**
 * Reconcile stale `streaming` messages to `interrupted` and stale
 * `pending` messages to `failed` (MN-P04-007, issue #51: pending
 * orphans previously blocked the conversation forever). A message
 * still active long after its last update belongs to a dead
 * request/process; partial content is preserved and the message is
 * never marked completed.
 */
export async function reconcileStaleStreamingMessages(
  db: Db,
  olderThanMinutes = 5,
  now: Date = new Date(),
): Promise<number> {
  const cutoff = new Date(now.getTime() - olderThanMinutes * 60 * 1000);
  const stale = await db
    .select({ id: messages.id, status: messages.status })
    .from(messages)
    .where(
      and(
        eq(messages.role, "assistant"),
        inArray(messages.status, ["pending", "streaming"]),
        lt(messages.updatedAt, cutoff),
      ),
    );

  if (stale.length === 0) return 0;

  let reconciled = 0;
  for (const from of ["streaming", "pending"] as const) {
    const ids = stale.filter((row) => row.status === from).map((row) => row.id);
    if (ids.length === 0) continue;
    const to = staleReconcileTargetStatus(from);
    if (!to) continue;
    await db
      .update(messages)
      .set({ status: to, errorCategory: "stream_interrupted", updatedAt: now })
      // Re-assert the source status in the UPDATE itself (issue #25):
      // a message that completed after selection must not be clobbered.
      .where(and(inArray(messages.id, ids), eq(messages.status, from)));
    reconciled += ids.length;
  }
  return reconciled;
}

export interface FinalizeAssistantInput {
  status: Extract<MessageStatus, "completed" | "interrupted" | "failed" | "cancelled">;
  content?: string;
  inputTokensReported?: number | null;
  outputTokensReported?: number | null;
  inputTokensEstimated?: number | null;
  outputTokensEstimated?: number | null;
  errorCategory?: string | null;
  errorMessage?: string | null;
}

export async function finalizeAssistantMessage(
  db: Db,
  userId: string,
  messageId: string,
  input: FinalizeAssistantInput,
): Promise<MessageRow> {
  const [owned] = await db
    .select({ message: messages })
    .from(messages)
    .innerJoin(conversations, eq(messages.conversationId, conversations.id))
    .where(and(eq(messages.id, messageId), eq(conversations.userId, userId)))
    .limit(1);

  const current = owned?.message;
  if (!current || current.role !== "assistant") {
    throw new ResourceNotFoundError();
  }

  assertMessageStatusTransition(current.status, input.status);

  const now = new Date();
  // Issue #55: finalize + leaf advancement atomically (see transition).
  return db.transaction(async (tx) => {
    const conversation = await lockOwnedConversation(tx, userId, current.conversationId);
    const [row] = await tx
      .update(messages)
      .set({
        status: input.status,
        content: input.content ?? current.content,
        inputTokensReported: input.inputTokensReported ?? current.inputTokensReported,
        outputTokensReported: input.outputTokensReported ?? current.outputTokensReported,
        inputTokensEstimated: input.inputTokensEstimated ?? current.inputTokensEstimated,
        outputTokensEstimated: input.outputTokensEstimated ?? current.outputTokensEstimated,
        errorCategory: input.errorCategory ?? current.errorCategory,
        errorMessage: input.errorMessage ?? current.errorMessage,
        completedAt: input.status === "completed" ? now : current.completedAt,
        updatedAt: now,
      })
      .where(and(eq(messages.id, messageId), eq(messages.status, current.status)))
      .returning();
    if (!row) {
      throw new Error(
        `Invalid message status transition: ${current.status} -> ${input.status} (concurrent modification).`,
      );
    }
    await advanceLeaf(tx, current.conversationId, conversation.activeLeafMessageId, messageId, now);
    return row as MessageRow;
  });
}
