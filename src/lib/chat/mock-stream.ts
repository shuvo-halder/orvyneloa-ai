/**
 * Deterministic mock reply generation for Phase 03 preview (ADR-019).
 * Pure functions so streaming behavior is unit-testable without timers
 * or a network. Replaced by the AI gateway in Phase 04.
 */

export function mockReplyFor(prompt: string): string {
  const trimmed = prompt.trim();
  const preview = trimmed.length > 120 ? `${trimmed.slice(0, 120)}…` : trimmed;
  return `Mock response: you said "${preview}". This is a development preview reply — in the full version this text streams from the provider and model shown above and is saved to PostgreSQL.`;
}

export function chunkText(text: string, chunkSize = 4): string[] {
  if (!text) return [];
  const chunks: string[] = [];
  for (let i = 0; i < text.length; i += chunkSize) {
    chunks.push(text.slice(i, i + chunkSize));
  }
  return chunks;
}
