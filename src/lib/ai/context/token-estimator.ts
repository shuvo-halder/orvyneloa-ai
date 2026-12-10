/**
 * Conservative token estimator (MN-P04-006, ADR-013).
 *
 * Provider-independent approximation: ~4 chars/token inflated by a
 * 25% safety factor, plus per-message role overhead. Estimates are
 * always labeled as estimates — provider-reported usage stays
 * authoritative when available.
 */

export function estimateTokens(text: string): number {
  if (!text) return 0;
  return Math.max(1, Math.ceil((text.length / 4) * 1.25));
}

export interface EstimatableMessage {
  role: string;
  content: string;
}

const PER_MESSAGE_OVERHEAD_TOKENS = 4;

export function estimateMessagesTokens(messages: readonly EstimatableMessage[]): number {
  return messages.reduce(
    (total, message) => total + PER_MESSAGE_OVERHEAD_TOKENS + estimateTokens(message.content),
    0,
  );
}
