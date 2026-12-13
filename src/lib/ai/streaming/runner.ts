import { normalizeProviderSdkError } from "@/lib/ai/providers/openai-compatible";
import {
  providerError,
  type ProviderAdapter,
  type ProviderChatRequest,
  type ProviderEvent,
  type ProviderFinishReason,
  type ProviderUsage,
} from "@/lib/ai/providers/types";

/**
 * Streaming consumption with cancellation + idle timeout (MN-P04-007).
 *
 * Wraps any ProviderAdapter: links the caller's AbortSignal to an
 * internal controller, races each iterator step against an idle
 * timeout, forwards partial content via `onPartial` (the orchestrator
 * decides persistence cadence), and reduces the stream to a terminal
 * outcome. A stream that emitted deltas can end `interrupted` or
 * `cancelled` — never `completed` without a `stop` finish event
 * (issue #20: `length`/`content_filter`/`error` finishes are mapped
 * by `finishOutcomeForReason`, never silently completed).
 */

export type StreamOutcomeStatus = "completed" | "cancelled" | "interrupted" | "failed";

export interface StreamOutcome {
  status: StreamOutcomeStatus;
  content: string;
  usage: ProviderUsage;
  finishReason: string | null;
  error: ReturnType<typeof providerError> | null;
  /** True once at least one delta was emitted (no midstream restart). */
  emittedDelta: boolean;
}

export interface ConsumeOptions {
  adapter: ProviderAdapter;
  request: ProviderChatRequest;
  signal: AbortSignal;
  idleTimeoutMs?: number;
  onPartial?: (contentSoFar: string) => void | Promise<void>;
  onUsage?: (usage: ProviderUsage) => void | Promise<void>;
}

const EMPTY_USAGE: ProviderUsage = {
  inputTokensReported: null,
  outputTokensReported: null,
  inputTokensEstimated: null,
  outputTokensEstimated: null,
};

class IdleTimeoutError extends Error {
  constructor() {
    super("Provider idle timeout");
    this.name = "IdleTimeoutError";
  }
}

/**
 * Map a provider finish reason to a terminal outcome (issue #20).
 * Only a natural `stop` is `completed`. A `length` finish means the
 * reply was cut off at the output token limit: with content already
 * emitted it is `interrupted` (partial reply kept, truncation error
 * surfaced, usage not logged as success); with nothing emitted it is
 * `failed`. `content_filter` and `error` finishes mirror the error
 * event rule (interrupted after deltas, failed before any).
 */
export function finishOutcomeForReason(
  reason: ProviderFinishReason,
  emittedDelta: boolean,
): Pick<StreamOutcome, "status" | "error"> {
  switch (reason) {
    case "stop":
      return { status: "completed", error: null };
    case "length":
      return {
        status: emittedDelta ? "interrupted" : "failed",
        error: providerError(
          "output_truncated",
          "The response was truncated at the output token limit.",
          { retryable: true },
        ),
      };
    case "content_filter":
      return {
        status: emittedDelta ? "interrupted" : "failed",
        error: providerError(
          "content_policy",
          "The provider blocked part of this response under its content policy.",
        ),
      };
    case "cancelled":
      return {
        status: "cancelled",
        error: providerError("cancelled", "Request cancelled."),
      };
    case "error":
      return {
        status: emittedDelta ? "interrupted" : "failed",
        error: providerError("provider_unavailable", "The provider reported an error.", {
          retryable: true,
        }),
      };
  }
}

export async function consumeProviderStream(options: ConsumeOptions): Promise<StreamOutcome> {
  const { adapter, request, signal, onPartial, onUsage } = options;
  const idleTimeoutMs = options.idleTimeoutMs ?? 30_000;

  const controller = new AbortController();
  const onExternalAbort = () => controller.abort();
  if (signal.aborted) controller.abort();
  else signal.addEventListener("abort", onExternalAbort, { once: true });

  let content = "";
  let usage: ProviderUsage = { ...EMPTY_USAGE };
  let emittedDelta = false;

  try {
    const iterator = adapter.streamChat(request, controller.signal)[Symbol.asyncIterator]();

    for (;;) {
      if (controller.signal.aborted) {
        return {
          status: "cancelled",
          content,
          usage,
          finishReason: null,
          error: providerError("cancelled", "Request cancelled."),
          emittedDelta,
        };
      }

      let timer: ReturnType<typeof setTimeout> | undefined;
      const timeout = new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new IdleTimeoutError()), idleTimeoutMs);
      });

      let step: IteratorResult<ProviderEvent>;
      try {
        step = await Promise.race([iterator.next(), timeout]);
      } finally {
        if (timer) clearTimeout(timer);
      }

      if (step.done) {
        // Iterator ended without a finish event: never pretend completion.
        return {
          status: emittedDelta ? "interrupted" : "failed",
          content,
          usage,
          finishReason: null,
          error: emittedDelta
            ? providerError("provider_unavailable", "The response stream ended unexpectedly.", {
                retryable: true,
              })
            : providerError("provider_unavailable", "The provider returned no response.", {
                retryable: true,
              }),
          emittedDelta,
        };
      }

      const event = step.value;
      switch (event.type) {
        case "delta":
          content += event.text;
          emittedDelta = true;
          await onPartial?.(content);
          break;
        case "usage":
          usage = event.usage;
          await onUsage?.(usage);
          break;
        case "finish": {
          const mapped = finishOutcomeForReason(event.reason, emittedDelta);
          return {
            status: mapped.status,
            content,
            usage,
            finishReason: event.reason,
            error: mapped.error,
            emittedDelta,
          };
        }
        case "error": {
          const cancelled = event.error.code === "cancelled" || controller.signal.aborted;
          return {
            status: cancelled ? "cancelled" : emittedDelta ? "interrupted" : "failed",
            content,
            usage,
            finishReason: null,
            error: event.error,
            emittedDelta,
          };
        }
      }
    }
  } catch (error) {
    if (error instanceof IdleTimeoutError) {
      controller.abort();
      return {
        status: emittedDelta ? "interrupted" : "failed",
        content,
        usage,
        finishReason: null,
        error: providerError("timeout", "The provider stopped responding.", { retryable: true }),
        emittedDelta,
      };
    }
    if (signal.aborted || controller.signal.aborted) {
      return {
        status: "cancelled",
        content,
        usage,
        finishReason: null,
        error: providerError("cancelled", "Request cancelled."),
        emittedDelta,
      };
    }
    return {
      status: emittedDelta ? "interrupted" : "failed",
      content,
      usage,
      finishReason: null,
      error: normalizeProviderSdkError(error),
      emittedDelta,
    };
  } finally {
    signal.removeEventListener("abort", onExternalAbort);
  }
}
