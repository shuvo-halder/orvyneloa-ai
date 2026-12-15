import { ResourceNotFoundError } from "@/lib/auth/guards";
import type { Db } from "@/lib/db/client";
import {
  chatRateLimitPolicy,
  consumeRateLimit,
  createDrizzleRateLimitStore,
} from "@/lib/security/rate-limit";
import { parseServerEnv } from "@/lib/validation/env";
import {
  OrchestratorError,
  executeChatTurn,
  type ChatStreamEvent,
  type ChatTurnInput,
} from "./orchestrator";

/**
 * Shared SSE response builder for chat turns (MN-P04-006/007,
 * reused by edit/regenerate in MN-P05-005). Ownership preflight
 * failures surface as JSON errors before the stream starts; once
 * streaming begins, terminal state travels as SSE events.
 *
 * Issue #37: the chat rate-limit bucket (RATE_LIMIT_CHAT_*, default
 * 20/min) is consumed HERE so chat, edit, and regenerate all share
 * the same generation budget instead of edit/regenerate slipping
 * under the generic API bucket at 6x the intended rate. Routes may
 * additionally apply the generic API bucket to their pre-stream
 * work. A limited request gets a JSON 429 (never an SSE stream).
 */
export async function chatSseResponse(options: {
  db: Db;
  userId: string;
  input: ChatTurnInput;
  signal: AbortSignal;
  onAbortReady?: (controller: AbortController) => void;
  preflight: () => Promise<void>;
}): Promise<Response> {
  const { db, userId, input, signal, onAbortReady, preflight } = options;

  const serverEnv = parseServerEnv(process.env);
  const rate = await consumeRateLimit(
    createDrizzleRateLimitStore(db),
    chatRateLimitPolicy({
      maxRequests: serverEnv.RATE_LIMIT_CHAT_MAX_REQUESTS,
      windowSeconds: serverEnv.RATE_LIMIT_CHAT_WINDOW_SECONDS,
    }),
    userId,
  );
  if (!rate.allowed) {
    return Response.json(
      {
        error: {
          code: "RATE_LIMITED",
          message: "Too many chat requests. Please slow down.",
          requestId: crypto.randomUUID(),
        },
      },
      { status: 429, headers: { "Cache-Control": "no-store" } },
    );
  }

  await preflight();

  const abortController = new AbortController();
  onAbortReady?.(abortController);
  const onClientAbort = () => abortController.abort();
  if (signal.aborted) abortController.abort();
  else signal.addEventListener("abort", onClientAbort, { once: true });

  const encoder = new TextEncoder();
  let closed = false;

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const emit = (event: ChatStreamEvent) => {
        if (closed) return;
        try {
          controller.enqueue(
            encoder.encode(`event: ${event.type}\ndata: ${JSON.stringify(event)}\n\n`),
          );
        } catch {
          closed = true;
        }
      };

      try {
        await executeChatTurn(db, input, abortController.signal, emit);
      } catch (error) {
        if (error instanceof OrchestratorError) {
          emit({
            type: "error",
            assistantMessageId: null,
            code: error.code,
            message: error.message,
            retryable: error.status >= 500,
          });
        } else if (error instanceof ResourceNotFoundError) {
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
          // Already closed by client disconnect.
        }
        signal.removeEventListener("abort", onClientAbort);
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
}
