/**
 * Conservative token estimator (MN-P04-006, ADR-013; issue #57).
 *
 * Script-aware: ASCII text averages ~4 chars/token, but CJK and
 * Indic scripts (Bengali included) tokenize at roughly <=1 char per
 * token in real tokenizers. Counting every non-ASCII codepoint as
 * ~1 token (then applying the 25% safety factor) keeps the estimate
 * conservative for mixed-script histories instead of under-budgeting
 * non-ASCII by ~3x. Estimates stay labeled as estimates —
 * provider-reported usage is authoritative when available.
 */

const SAFETY_FACTOR = 1.25;
const ASCII_CHARS_PER_TOKEN = 4;

export function estimateTokens(text: string): number {
  if (!text) return 0;
  let ascii = 0;
  let nonAscii = 0;
  for (const char of text) {
    if ((char.codePointAt(0) ?? 0) < 128) ascii += 1;
    else nonAscii += 1;
  }
  const raw = ascii / ASCII_CHARS_PER_TOKEN + nonAscii;
  return Math.max(1, Math.ceil(raw * SAFETY_FACTOR));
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
