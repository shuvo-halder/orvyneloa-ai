/**
 * Context truncation notice formatting (MN-P05-002). Pure + tested.
 * The complete history always remains stored; only the provider
 * request was truncated to fit the model budget.
 */
export function formatContextNotice(droppedMessageCount: number): string | null {
  if (!Number.isFinite(droppedMessageCount) || droppedMessageCount <= 0) return null;
  const noun = droppedMessageCount === 1 ? "message" : "messages";
  return `Older context omitted: ${droppedMessageCount} ${noun} did not fit the model's context window and were not sent to the provider. Your full conversation history is preserved.`;
}
