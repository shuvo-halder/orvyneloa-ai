import { z } from "zod";

import { chatSseResponse } from "@/lib/ai/streaming/sse-response";
import { handleApiError } from "@/lib/api/http";
import { getDb } from "@/lib/db/client";
import {
  getOwnedMessageById,
  reconcileStaleStreamingMessages,
} from "@/lib/db/repositories/messages";
import {
  assertRequestOrigin,
  enforceApiRateLimit,
  errorResponse,
  readJsonBody,
  requireApiUser,
} from "@/lib/api/http";

const regenerateSchema = z.object({
  clientRequestId: z.uuid(),
});

/**
 * POST /api/messages/[id]/regenerate (MN-P05-005).
 * Creates a sibling assistant reply under the same user message;
 * the original response is preserved untouched. Idempotent via the
 * regenerate key stored on the new assistant row.
 */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireApiUser();
    if (!user) return errorResponse("UNAUTHENTICATED", "Authentication required.", 401);
    assertRequestOrigin(request);
    await enforceApiRateLimit(user.id);

    const { id } = await params;
    const target = await getOwnedMessageById(getDb(), user.id, id);
    if (!target || target.role !== "assistant" || !target.parentMessageId) {
      return errorResponse("NOT_FOUND", "Resource not found.", 404);
    }

    const parentUser = await getOwnedMessageById(getDb(), user.id, target.parentMessageId);
    if (!parentUser || parentUser.role !== "user") {
      return errorResponse("NOT_FOUND", "Resource not found.", 404);
    }

    const input = regenerateSchema.parse(await readJsonBody(request));
    const db = getDb();

    await reconcileStaleStreamingMessages(db, 5).catch(() => 0);

    return await chatSseResponse({
      db,
      userId: user.id,
      input: {
        userId: user.id,
        conversationId: target.conversationId,
        content: parentUser.content,
        mode: "manual",
        idempotencyKey: `regen:${input.clientRequestId}`,
        assistantIdempotencyKey: `regen:${input.clientRequestId}`,
        requestId: crypto.randomUUID(),
        existingUserMessageId: parentUser.id,
      },
      signal: request.signal,
      preflight: async () => undefined,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
