import { getDb } from "@/lib/db/client";
import { getOwnedConversation } from "@/lib/db/repositories/conversations";
import { reconcileStaleStreamingMessages } from "@/lib/db/repositories/messages";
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
import { executeChatTurn, type ChatStreamEvent } from "@/lib/ai/streaming/orchestrator";
import { IDEMPOTENCY_KEY_MAX, IDEMPOTENCY_KEY_MIN, chatRequestSchema } from "@/lib/validation/chat";
import { ResourceNotFoundError } from "@/lib/auth/guards";

/**
 * POST /api/chat — SSE streaming chat turn (MN-P04-006/007).
 *
 * Auth/validation/origin/ownership failures return JSON errors before
 * the stream starts. Once streaming begins, terminal state is conveyed
 * via SSE events; a connection close without a `done` event means the
 * response was interrupted, never completed.
 */

const CHAT_RATE_LIMIT: RateLimitPolicy = { bucket: "chat", limit: 20, windowSeconds: 60 };

function encodeEvent(event: ChatStreamEvent): string {
  return `event: ${event.type}\ndata: ${JSON.stringify(event)}\n\n`;
}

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

    const abortController = new AbortController();
    const onClientAbort = () => abortController.abort();
    if (request.signal.aborted) abortController.abort();
    else request.signal.addEventListener("abort", onClientAbort, { once: true });

    const encoder = new TextEncoder();
    let closed = false;

    const stream = new ReadableStream<Uint8Array>({
      async start(controller) {
        const emit = (event: ChatStreamEvent) => {
          if (closed) return;
          try {
            controller.enqueue(encoder.encode(encodeEvent(event)));
          } catch {
            closed = true;
          }
        };

        try {
          await executeChatTurn(
            getDb(),
            {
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
            abortController.signal,
            emit,
          );
        } catch (error) {
          if (error instanceof ResourceNotFoundError) {
            emit({
              type: "error",
              assistantMessageId: null,
              code: "NOT_FOUND",
              message: "Resource not found.",
              retryable: false,
            });
          } else {
            console.error("Chat stream error", error instanceof Error ? error.name : "unknown");
            emit({
              type: "error",
              assistantMessageId: null,
              code: "INTERNAL_ERROR",
              message: "Something went wrong while generating the response.",
              retryable: true,
            });
          }
          emit({ type: "done", assistantMessageId: null, status: "failed" });
        } finally {
          closed = true;
          try {
            controller.close();
          } catch {
            // Already closed by the client disconnect path.
          }
          request.signal.removeEventListener("abort", onClientAbort);
        }
      },
      cancel() {
        closed = true;
        abortController.abort();
      },
    });

    return new Response(stream, {
      status: 200,
      headers: {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-store",
        Connection: "keep-alive",
        "X-Accel-Buffering": "no",
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}
