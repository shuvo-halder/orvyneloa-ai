import { z } from "zod";

import { handleApiError } from "@/lib/api/http";
import { getDb } from "@/lib/db/client";
import { chatSseResponse } from "@/lib/ai/streaming/sse-response";
import {
  createUserMessage,
  findAssistantReplyForUserMessage,
  findUserMessageByIdempotencyKey,
  getActiveBranchMessages,
  getOwnedMessageById,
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
    let newUser = raced;
    if (!newUser) {
      try {
        newUser = await createUserMessage(db, user.id, {
          conversationId: target.conversationId,
          content: input.content,
          parentMessageId: target.parentMessageId,
          idempotencyKey: editKey,
        });
      } catch (error) {
        // Concurrent duplicate won the insert race: reuse its row.
        if (!isUniqueViolationError(error)) throw error;
        newUser = await findUserMessageByIdempotencyKey(db, target.conversationId, editKey);
        if (!newUser) throw error;
      }
    }

    await reconcileStaleStreamingMessages(db, 5).catch(() => 0);

    return await chatSseResponse({
      db,
      userId: user.id,
      input: {
        userId: user.id,
        conversationId: target.conversationId,
        content: input.content,
        mode: "manual",
        idempotencyKey: `edit-assist:${input.clientRequestId}`,
        assistantIdempotencyKey: `edit-assist:${input.clientRequestId}`,
        requestId: crypto.randomUUID(),
        existingUserMessageId: newUser.id,
      },
      signal: request.signal,
      preflight: async () => {
        const dupAssistant = await findAssistantReplyForUserMessage(db, newUser.id);
        void dupAssistant;
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}
