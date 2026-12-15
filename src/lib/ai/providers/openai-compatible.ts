import { createOpenAICompatible } from "@ai-sdk/openai-compatible";
import { streamText } from "ai";

import {
  providerError,
  type NormalizedProviderError,
  type ProviderAdapter,
  type ProviderChatRequest,
  type ProviderEvent,
} from "./types";

/**
 * OpenAI-compatible adapter (MN-P04-003, ADR-003/ADR-010).
 *
 * Built on the Vercel AI SDK (`ai` + `@ai-sdk/openai-compatible`)
 * behind our provider-independent contract. The endpoint is a fixed
 * server-side HTTPS URL whose host must be on an explicit allowlist —
 * never user input. Credentials come from server environment only.
 * This adapter is disabled in the registry until a concrete provider
 * is verified (ADR-020); constructing it with incomplete config
 * throws a safe validation error (no secret values in messages).
 */

export interface OpenAICompatibleConfig {
  baseURL: string;
  apiKey: string;
  allowedHosts: readonly string[];
  /** Total request timeout in ms (issue #22: PROVIDER_REQUEST_TIMEOUT_MS). */
  requestTimeoutMs?: number;
  /** Test seam: replaces global fetch inside the AI SDK provider. */
  fetchImpl?: typeof fetch;
}

export function validateOpenAICompatibleConfig(config: {
  baseURL: string;
  apiKey: string;
  allowedHosts: readonly string[];
  requestTimeoutMs?: number;
}): string[] {
  const issues: string[] = [];

  let url: URL | undefined;
  try {
    url = new URL(config.baseURL);
  } catch {
    issues.push("baseURL must be a valid URL");
  }

  if (url) {
    if (url.protocol !== "https:") issues.push("baseURL must use https");
    if (url.username || url.password) {
      issues.push("baseURL must not contain embedded credentials");
    }
    if (url.hash) issues.push("baseURL must not contain a fragment");

    const allowed = config.allowedHosts.map((h) => h.trim().toLowerCase()).filter(Boolean);
    if (allowed.length === 0) {
      issues.push("allowedHosts must not be empty");
    } else if (!allowed.includes(url.hostname.toLowerCase())) {
      issues.push("baseURL host is not on the allowlist");
    }
  }

  if (!config.apiKey.trim()) issues.push("apiKey is required");

  if (
    config.requestTimeoutMs !== undefined &&
    (!Number.isFinite(config.requestTimeoutMs) || config.requestTimeoutMs <= 0)
  ) {
    issues.push("requestTimeoutMs must be a positive number");
  }

  return issues;
}

function errorStatus(error: unknown): number | undefined {
  if (typeof error !== "object" || error === null) return undefined;
  const record = error as Record<string, unknown>;
  for (const key of ["status", "statusCode"] as const) {
    const value = record[key];
    if (typeof value === "number") return value;
  }
  const response = record["response"];
  if (typeof response === "object" && response !== null) {
    const status = (response as Record<string, unknown>)["status"];
    if (typeof status === "number") return status;
  }
  return undefined;
}

function errorText(error: unknown): string {
  if (error instanceof Error) return error.message.toLowerCase();
  if (typeof error === "string") return error.toLowerCase();
  if (typeof error === "object" && error !== null) {
    const message = (error as Record<string, unknown>)["message"];
    if (typeof message === "string") return message.toLowerCase();
  }
  return "";
}

/**
 * Map arbitrary SDK/transport errors to safe normalized errors.
 * Upstream messages are never forwarded (they may contain secrets).
 */
export function normalizeProviderSdkError(error: unknown): NormalizedProviderError {
  const status = errorStatus(error);
  const text = errorText(error);
  const name = error instanceof Error ? error.name.toLowerCase() : "";

  if (name === "aborterror" || text.includes("aborted")) {
    return providerError("cancelled", "Request cancelled.");
  }
  if (
    status === 401 ||
    status === 403 ||
    text.includes("unauthorized") ||
    text.includes("invalid api key") ||
    text.includes("incorrect api key")
  ) {
    return providerError(
      "authentication_failed",
      "The provider rejected the configured credentials.",
      {
        status,
      },
    );
  }
  if (status === 429 || text.includes("rate limit") || text.includes("too many requests")) {
    const quota =
      text.includes("quota") ||
      text.includes("insufficient") ||
      text.includes("billing") ||
      text.includes("credit");
    return quota
      ? providerError("quota_exhausted", "The provider reports that quota is exhausted.", {
          status,
        })
      : providerError("rate_limited", "The provider rate limit was reached.", {
          retryable: true,
          status,
        });
  }
  if (
    text.includes("content policy") ||
    text.includes("content_filter") ||
    text.includes("safety") ||
    text.includes("moderation")
  ) {
    return providerError(
      "content_policy",
      "The provider rejected this request under its content policy.",
      {
        status,
      },
    );
  }
  if (status === 400 || text.includes("invalid request")) {
    return providerError("invalid_request", "The provider rejected the request as invalid.", {
      status,
    });
  }
  if (text.includes("timed out") || text.includes("timeout")) {
    return providerError("timeout", "The provider did not respond in time.", {
      retryable: true,
      status,
    });
  }
  if (status !== undefined && status >= 500) {
    return providerError("provider_unavailable", "The provider is temporarily unavailable.", {
      retryable: true,
      status,
    });
  }
  if (status !== undefined) {
    return providerError("provider_unavailable", "The provider returned an error.", { status });
  }
  return providerError("network_error", "Could not reach the provider.", { retryable: true });
}

function mapFinishReason(reason: string): "stop" | "length" | "content_filter" | "error" {
  switch (reason) {
    case "length":
      return "length";
    case "content-filter":
      return "content_filter";
    case "error":
      return "error";
    default:
      return "stop";
  }
}

export function createOpenAICompatibleAdapter(config: OpenAICompatibleConfig): ProviderAdapter {
  const issues = validateOpenAICompatibleConfig(config);
  if (issues.length > 0) {
    throw new Error(`Invalid OpenAI-compatible configuration: ${issues.join("; ")}`);
  }

  const provider = createOpenAICompatible({
    name: "orvyneloa-openai-compatible",
    baseURL: config.baseURL,
    apiKey: config.apiKey,
    includeUsage: true,
    ...(config.fetchImpl ? { fetch: config.fetchImpl } : {}),
  });

  return {
    slug: "openai-compatible",
    displayName: "OpenAI-compatible (external)",
    async *streamChat(
      request: ProviderChatRequest,
      signal: AbortSignal,
    ): AsyncIterable<ProviderEvent> {
      if (signal.aborted) {
        yield { type: "error", error: providerError("cancelled", "Request cancelled.") };
        return;
      }

      try {
        const result = streamText({
          model: provider.chatModel(request.modelKey),
          messages: request.messages.map((m) => ({ role: m.role, content: m.content })),
          abortSignal: signal,
          maxRetries: 0,
          // Issue #22: total request timeout from env (AI SDK `timeout`).
          ...(config.requestTimeoutMs !== undefined ? { timeout: config.requestTimeoutMs } : {}),
          ...(request.maxOutputTokens !== undefined
            ? { maxOutputTokens: request.maxOutputTokens }
            : {}),
          ...(request.temperature !== undefined ? { temperature: request.temperature } : {}),
        });

        for await (const part of result.fullStream) {
          if (signal.aborted) {
            yield {
              type: "error",
              error: providerError("cancelled", "Request cancelled."),
            };
            return;
          }

          switch (part.type) {
            case "text-delta":
              yield { type: "delta", text: part.text };
              break;
            case "finish-step": {
              const usage = part.usage as {
                inputTokens?: number | undefined;
                outputTokens?: number | undefined;
              };
              yield {
                type: "usage",
                usage: {
                  inputTokensReported: usage.inputTokens ?? null,
                  outputTokensReported: usage.outputTokens ?? null,
                  inputTokensEstimated: null,
                  outputTokensEstimated: null,
                },
              };
              break;
            }
            case "finish":
              yield { type: "finish", reason: mapFinishReason(part.finishReason) };
              return;
            case "abort":
              yield {
                type: "error",
                error: providerError("cancelled", "Request cancelled."),
              };
              return;
            case "error":
              yield { type: "error", error: normalizeProviderSdkError(part.error) };
              return;
            default:
              break;
          }
        }
      } catch (error) {
        yield { type: "error", error: normalizeProviderSdkError(error) };
      }
    },
  };
}
