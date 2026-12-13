/**
 * Provider adapter contract (MN-P04-001, ADR-003).
 *
 * This module is the provider-independent boundary of the AI gateway.
 * Adapters must not import React, Next.js, repositories, or any UI
 * code — they receive plain request objects and yield normalized
 * events. Everything downstream (orchestrator, SSE route, UI) speaks
 * only this vocabulary.
 */

export type ProviderMessageRole = "system" | "user" | "assistant";

export interface ProviderMessage {
  role: ProviderMessageRole;
  content: string;
}

export type ProviderErrorCode =
  | "authentication_failed"
  | "rate_limited"
  | "quota_exhausted"
  | "timeout"
  | "content_policy"
  | "invalid_request"
  | "provider_unavailable"
  | "network_error"
  | "cancelled"
  | "output_truncated"
  | "unknown";

export interface NormalizedProviderError {
  code: ProviderErrorCode;
  /** Safe, displayable message. Never contains secrets or raw upstream bodies. */
  message: string;
  /** Whether a pre-stream retry/fallback could ever be sensible. */
  retryable: boolean;
  /** Upstream HTTP status when known. */
  status?: number;
}

export interface ProviderUsage {
  inputTokensReported: number | null;
  outputTokensReported: number | null;
  inputTokensEstimated: number | null;
  outputTokensEstimated: number | null;
}

export type ProviderFinishReason = "stop" | "length" | "content_filter" | "error" | "cancelled";

export type ProviderEvent =
  | { type: "delta"; text: string }
  | { type: "usage"; usage: ProviderUsage }
  | { type: "finish"; reason: ProviderFinishReason }
  | { type: "error"; error: NormalizedProviderError };

export interface ProviderChatRequest {
  /** Provider-side model identifier (e.g. registry modelKey). */
  modelKey: string;
  messages: readonly ProviderMessage[];
  maxOutputTokens?: number;
  temperature?: number;
  /** Test-only mock behavior hooks (interpreted by the mock adapter). */
  mock?: MockBehavior;
}

export interface MockBehavior {
  /** 0-based chunk index at which to fail instead of emitting. */
  failAtChunk?: number;
  errorCode?: ProviderErrorCode;
  chunkSize?: number;
  /** Synthetic reported usage emitted before finish (mock only). */
  reportedInputTokens?: number;
  reportedOutputTokens?: number;
}

export interface ProviderAdapter {
  /** Stable provider slug, e.g. "mock" or "openai-compatible". */
  readonly slug: string;
  readonly displayName: string;
  /**
   * Stream a chat completion as normalized events.
   * Must stop promptly when `signal` aborts (yielding nothing further
   * or a single cancelled error) and must never throw raw provider
   * errors — normalize them into `error` events.
   */
  streamChat(request: ProviderChatRequest, signal: AbortSignal): AsyncIterable<ProviderEvent>;
}

export interface ProviderDefinition {
  slug: string;
  displayName: string;
  adapterKind: "mock" | "openai_compatible";
  isEnabled: boolean;
  requiresConsent: boolean;
}

export type PricingStatus = "verified_free" | "verified_paid" | "unknown";

export interface ModelDefinition {
  /** Registry-stable id (also used as the UI select value). */
  id: string;
  providerSlug: string;
  modelKey: string;
  displayName: string;
  contextWindow: number;
  maxOutputTokens: number | null;
  capabilities: readonly string[];
  isEnabled: boolean;
  freeEligible: boolean;
  pricingStatus: PricingStatus;
  inputPricePerMillion: string | null;
  outputPricePerMillion: string | null;
  /** Official pricing page used for verification, when recorded. */
  pricingSourceUrl?: string | null;
  /**
   * ISO timestamp of the last pricing verification.
   * Required for free eligibility; stale values fail closed (ADR-004).
   */
  pricingVerifiedAt: string | null;
}

export function providerError(
  code: ProviderErrorCode,
  message: string,
  options: { retryable?: boolean; status?: number } = {},
): NormalizedProviderError {
  return {
    code,
    message,
    retryable: options.retryable ?? false,
    ...(options.status !== undefined ? { status: options.status } : {}),
  };
}
