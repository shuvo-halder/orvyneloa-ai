import { estimateTokens } from "./token-estimator";

/**
 * Optional extractive summarization (MN-P05-003).
 *
 * Deliberately local and deterministic: no provider call, no cost,
 * nothing leaves the server. The "summary" is an extractive digest
 * (first words of each covered message) — clearly labeled as such.
 * Disabled by default; callers must pass explicit opt-in flags.
 * Stored summaries never replace the original messages.
 */

export interface SummarizableMessage {
  id: string;
  role: string;
  content: string;
}

export type SummarizeResult =
  | { status: "disabled" }
  | { status: "empty" }
  | { status: "ok"; content: string; tokenCountEstimated: number };

const MAX_SUMMARY_CHARS = 2400;
const PER_MESSAGE_PREVIEW_CHARS = 180;

function preview(content: string): string {
  const collapsed = content.replace(/\s+/g, " ").trim();
  return collapsed.length > PER_MESSAGE_PREVIEW_CHARS
    ? `${collapsed.slice(0, PER_MESSAGE_PREVIEW_CHARS)}…`
    : collapsed;
}

export function summarizeSegment(
  messages: readonly SummarizableMessage[],
  options: { enabled: boolean },
): SummarizeResult {
  if (!options.enabled) return { status: "disabled" };
  const usable = messages.filter((m) => m.content.trim().length > 0);
  if (usable.length === 0) return { status: "empty" };

  const lines = usable.map((m) => `- ${m.role}: ${preview(m.content)}`);
  const header = `Extractive summary of ${usable.length} earlier message(s), generated locally without a provider:`;
  let content = [header, ...lines].join("\n");
  if (content.length > MAX_SUMMARY_CHARS) {
    content = `${content.slice(0, MAX_SUMMARY_CHARS - 1)}…`;
  }

  return { status: "ok", content, tokenCountEstimated: estimateTokens(content) };
}
