import type { MessageStatus } from "@/lib/db/repositories/messages";
import type { ProviderErrorCode } from "@/lib/ai/providers/types";

/**
 * Safe retry policy (MN-P05-007). Pure and unit-tested.
 *
 * - Automatic retry: at most once, only when nothing was emitted and
 *   the failure is retryable, and never for rate-limit/quota errors
 *   (retrying those would circumvent provider limits).
 * - Manual retry (user clicks Retry/Regenerate): always available as
 *   a new branch for terminal non-completed responses; never while a
 *   stream is still pending/streaming (that would duplicate calls).
 */

export interface RetryDecisionInput {
  status: MessageStatus;
  emittedDelta: boolean;
  errorCode?: ProviderErrorCode | string | null;
  /**
   * Whether the normalized error is marked retryable. When explicitly
   * false, automatic retry is denied regardless of code (issue #28:
   * e.g. content_policy must never fall back to another provider).
   * Omitted = code-based decision only (backwards compatible).
   */
  retryable?: boolean;
  automaticAttempts: number;
}

export function decideAutomaticRetry(input: RetryDecisionInput): boolean {
  if (input.automaticAttempts >= 1) return false;
  if (input.status !== "failed") return false;
  if (input.emittedDelta) return false;
  if (input.retryable === false) return false;
  if (input.errorCode === "rate_limited" || input.errorCode === "quota_exhausted") return false;
  if (input.errorCode === "cancelled" || input.errorCode === "authentication_failed") return false;
  return true;
}

export function canManualRetry(status: MessageStatus): boolean {
  return status === "failed" || status === "interrupted" || status === "cancelled";
}
