import {
  providerError,
  type ProviderAdapter,
  type ProviderChatRequest,
  type ProviderEvent,
} from "./types";

/**
 * Deterministic mock provider (MN-P04-002).
 *
 * No network, no randomness, no timers: yields the same chunks for
 * the same request every run. Failure injection via
 * `request.mock.failAtChunk` / `errorCode` lets tests cover error,
 * cancellation, and interruption paths deterministically.
 * Emitted usage is labeled by the orchestrator as mock-reported.
 */

function lastUserText(request: ProviderChatRequest): string {
  for (let i = request.messages.length - 1; i >= 0; i--) {
    const message = request.messages[i];
    if (message?.role === "user") return message.content;
  }
  return "";
}

export function buildMockReply(request: ProviderChatRequest): string {
  const prompt = lastUserText(request).trim();
  const preview = prompt.length > 160 ? `${prompt.slice(0, 160)}…` : prompt;
  return `Mock response from ${request.modelKey}: you said "${preview}". This deterministic reply is generated locally for development and tests; no provider was contacted.`;
}

function chunkReply(text: string, chunkSize: number): string[] {
  const size = Math.max(1, chunkSize);
  const chunks: string[] = [];
  for (let i = 0; i < text.length; i += size) {
    chunks.push(text.slice(i, i + size));
  }
  return chunks;
}

export class MockProviderAdapter implements ProviderAdapter {
  readonly slug = "mock";
  readonly displayName = "Mock Provider";

  async *streamChat(
    request: ProviderChatRequest,
    signal: AbortSignal,
  ): AsyncIterable<ProviderEvent> {
    const mock = request.mock ?? {};
    const chunks = chunkReply(buildMockReply(request), mock.chunkSize ?? 24);

    for (let i = 0; i < chunks.length; i++) {
      if (signal.aborted) {
        yield {
          type: "error",
          error: providerError("cancelled", "Request cancelled.", { retryable: false }),
        };
        return;
      }

      if (mock.failAtChunk !== undefined && i === mock.failAtChunk) {
        yield {
          type: "error",
          error: providerError(
            mock.errorCode ?? "provider_unavailable",
            "Mock provider failure injected by test.",
            {
              retryable: true,
              status: 503,
            },
          ),
        };
        return;
      }

      yield { type: "delta", text: chunks[i] as string };
    }

    if (signal.aborted) {
      yield {
        type: "error",
        error: providerError("cancelled", "Request cancelled.", { retryable: false }),
      };
      return;
    }

    yield {
      type: "usage",
      usage: {
        inputTokensReported: mock.reportedInputTokens ?? null,
        outputTokensReported: mock.reportedOutputTokens ?? null,
        inputTokensEstimated: null,
        outputTokensEstimated: null,
      },
    };
    yield { type: "finish", reason: "stop" };
  }
}

export const mockProvider = new MockProviderAdapter();
