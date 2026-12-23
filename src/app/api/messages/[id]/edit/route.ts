import { z } from "zod";

import { handleApiError } from "@/lib/api/http";
import { getDb } from "@/lib/db/client";
import { chatSseResponse } from "@/lib/ai/streaming/sse-response";
import { preflightChatTarget, type ChatTurnInput } from "@/lib/ai/streaming/orchestrator";
import {
  createUserMessage,
  findAssistantReplyForUserMessage,
  findUserMessageByIdempotencyKey,
  getActiveBranchMessages,
  getOwnedMessageById,
  hasActiveStreamingAssistant,
  isUniqueViolationError,
  reconcileStaleStreamingMessages,
} from "@/lib/db/repositories/messages";
import {
  assertRequestOrigin,
  enforceApiRateLimit,
  errorResponse,
  readJsonBody,
  requireApiUser,
} from "@/lib/api/http";

const editSchema = z.object({
  content: z.string().trim().min(1).max(32_000),
  clientRequestId: z.uuid(),
});

/**
 * POST /api/messages/[id]/edit (MN-P05-005).
 * Creates a new user-message branch (original immutable) and streams
 * a fresh assistant reply for it. Idempotent via the edit key.
 */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireApiUser();
    if (!user) return errorResponse("UNAUTHENTICATED", "Authentication required.", 401);
    assertRequestOrigin(request);
    await enforceApiRateLimit(user.id);

    const { id } = await params;
    const target = await getOwnedMessageById(getDb(), user.id, id);
    if (!target || target.role !== "user") {
      return errorResponse("NOT_FOUND", "Resource not found.", 404);
    }

    // Issue #28 + API contract: edit only targets on the ACTIVE
    // branch. Editing a message from an abandoned branch would
    // silently create a branch off a path the user is not viewing.
    const activeBranch = await getActiveBranchMessages(getDb(), user.id, target.conversationId);
    if (!activeBranch.some((m) => m.id === target.id)) {
      return errorResponse(
        "MESSAGE_NOT_IN_ACTIVE_BRANCH",
        "Only messages on the active branch can be edited.",
        409,
      );
    }

    const input = editSchema.parse(await readJsonBody(request, 64_768));
    const editKey = `edit:${input.clientRequestId}`;
    const db = getDb();

    const raced = await findUserMessageByIdempotencyKey(db, target.conversationId, editKey);

    const turnInput: ChatTurnInput = {
      userId: user.id,
      conversationId: target.conversationId,
      content: input.content,
      mode: "manual",
      idempotencyKey: `edit-assist:${input.clientRequestId}`,
      assistantIdempotencyKey: `edit-assist:${input.clientRequestId}`,
      requestId: crypto.randomUUID(),
      existingUserMessageId: raced?.id ?? null,
    };

    if (!raced) {
      // Issue #56: ALL guards run before the edited branch is
      // persisted — a failed request must not move the leaf or
      // leave orphan rows. Rate limit is consumed inside
      // chatSseResponse before preflight creates the message.
      await reconcileStaleStreamingMessages(db, 5).catch(() => 0);
      if (await hasActiveStreamingAssistant(db, target.conversationId).catch(() => false)) {
        return errorResponse(
          "STREAM_ACTIVE",
          "Another response is still generating in this conversation.",
          409,
        );
      }
      const ineligible = await preflightChatTarget(db, turnInput);
      if (ineligible) {
        return errorResponse(ineligible.code, ineligible.message, ineligible.status);
      }
    }

    return await chatSseResponse({
      db,
      userId: user.id,
      input: turnInput,
      signal: request.signal,
      preflight: async () => {
        if (turnInput.existingUserMessageId) return;
        // Re-check active stream after rate-limit consumption, then
        // create the edited user message (leaf moves only now).
        if (await hasActiveStreamingAssistant(db, target.conversationId)) {
          const { HttpError } = await import("@/lib/api/http");
          throw new HttpError(
            "STREAM_ACTIVE",
            "Another response is still generating in this conversation.",
            409,
          );
        }
        try {
          const created = await createUserMessage(db, user.id, {
            conversationId: target.conversationId,
            content: input.content,
            parentMessageId: target.parentMessageId,
            idempotencyKey: editKey,
          });
          turnInput.existingUserMessageId = created.id;
        } catch (error) {
          if (!isUniqueViolationError(error)) throw error;
          const winner = await findUserMessageByIdempotencyKey(
            db,
            target.conversationId,
            editKey,
          );
          if (!winner) throw error;
          turnInput.existingUserMessageId = winner.id;
        }
        const dupAssistant = await findAssistantReplyForUserMessage(
          db,
          turnInput.existingUserMessageId,
        );
        void dupAssistant;
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}
