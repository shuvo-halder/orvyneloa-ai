import { getDb } from "@/lib/db/client";
import { getOwnedConversation } from "@/lib/db/repositories/conversations";
import {
  hasActiveStreamingAssistant,
  reconcileStaleStreamingMessages,
} from "@/lib/db/repositories/messages";
import {
  assertRequestOrigin,
  errorResponse,
  handleApiError,
  readJsonBody,
  requireApiUser,
} from "@/lib/api/http";
import {
  consumeRateLimit,
  createDrizzleRateLimitStore,
  type RateLimitPolicy,
} from "@/lib/security/rate-limit";
import { chatSseResponse } from "@/lib/ai/streaming/sse-response";
import { IDEMPOTENCY_KEY_MAX, IDEMPOTENCY_KEY_MIN, chatRequestSchema } from "@/lib/validation/chat";

/**
 * POST /api/chat — SSE streaming chat turn (MN-P04-006/007).
 *
 * Auth/validation/origin/ownership failures return JSON errors before
 * the stream starts. Once streaming begins, terminal state is conveyed
 * via SSE events; a connection close without a `done` event means the
 * response was interrupted, never completed.
 */

const CHAT_RATE_LIMIT: RateLimitPolicy = { bucket: "chat", limit: 20, windowSeconds: 60 };

export async function POST(request: Request) {
  try {
    const user = await requireApiUser();
    if (!user) return errorResponse("UNAUTHENTICATED", "Authentication required.", 401);

    assertRequestOrigin(request);

    const idempotencyKey = request.headers.get("idempotency-key") ?? "";
    if (
      idempotencyKey.length < IDEMPOTENCY_KEY_MIN ||
      idempotencyKey.length > IDEMPOTENCY_KEY_MAX
    ) {
      return errorResponse(
        "VALIDATION_ERROR",
        `Idempotency-Key header is required (${IDEMPOTENCY_KEY_MIN}–${IDEMPOTENCY_KEY_MAX} characters).`,
        400,
      );
    }

    const rate = await consumeRateLimit(
      createDrizzleRateLimitStore(getDb()),
      CHAT_RATE_LIMIT,
      user.id,
    );
    if (!rate.allowed) {
      return errorResponse("RATE_LIMITED", "Too many chat requests. Please slow down.", 429);
    }

    const input = chatRequestSchema.parse(await readJsonBody(request, 64_768));

    // Ownership preflight so failures return JSON before SSE headers.
    const conversation = await getOwnedConversation(getDb(), user.id, input.conversationId);
    if (!conversation) {
      return errorResponse("NOT_FOUND", "Resource not found.", 404);
    }

    // Best-effort stale-stream reconciliation (MN-P04-007).
    await reconcileStaleStreamingMessages(getDb(), 5).catch(() => 0);

    // Single-active-stream guard (issue #36): 409 JSON before SSE starts.
    if (await hasActiveStreamingAssistant(getDb(), input.conversationId).catch(() => false)) {
      return errorResponse(
        "STREAM_ACTIVE",
        "Another response is still generating in this conversation.",
        409,
      );
    }

    return await chatSseResponse({
      db: getDb(),
      userId: user.id,
      input: {
        userId: user.id,
        conversationId: input.conversationId,
        content: input.content,
        mode: input.mode,
        modelId: input.modelId ?? null,
        providerSlug: input.providerSlug ?? null,
        modelKey: input.modelKey ?? null,
        idempotencyKey,
        requestId: crypto.randomUUID(),
      },
      signal: request.signal,
      preflight: async () => undefined,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
