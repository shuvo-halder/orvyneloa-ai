import type { ProviderMessage } from "@/lib/ai/providers/types";
import { estimateMessagesTokens, estimateTokens } from "./token-estimator";

/**
 * Context construction (MN-P04-006; full budgeting/summaries in
 * MN-P05-001). Persistent history is never modified — this only
 * selects what fits the model's window for one request.
 */

export class ContextTooLargeError extends Error {
  constructor(message = "System prompt exceeds the model context budget.") {
    super(message);
    this.name = "ContextTooLargeError";
  }
}

export interface BuildContextInput {
  systemPrompt?: string | null;
  /** Chronological active-branch history (user/assistant only). */
  history: readonly ProviderMessage[];
  contextLimit: number;
  maxOutputTokens: number;
  safetyMarginTokens?: number;
}

export interface BuiltContext {
  messages: ProviderMessage[];
  estimatedInputTokens: number;
  truncated: boolean;
  droppedMessageCount: number;
}

export function buildContext(input: BuildContextInput): BuiltContext {
  const safety = input.safetyMarginTokens ?? 512;
  const budget = input.contextLimit - input.maxOutputTokens - safety;
  if (budget <= 0) {
    throw new ContextTooLargeError(
      "Context limit leaves no room for output tokens and safety margin.",
    );
  }

  const messages: ProviderMessage[] = [];
  let used = 0;

  if (input.systemPrompt?.trim()) {
    const systemMessage: ProviderMessage = {
      role: "system",
      content: input.systemPrompt,
    };
    const cost = estimateMessagesTokens([systemMessage]);
    if (cost > budget) {
      throw new ContextTooLargeError();
    }
    messages.push(systemMessage);
    used += cost;
  }

  // Newest-first selection within the remaining budget, then restore
  // chronological order. The full history stays in the database.
  const selected: ProviderMessage[] = [];
  for (let i = input.history.length - 1; i >= 0; i--) {
    const message = input.history[i] as ProviderMessage;
    const cost = estimateMessagesTokens([message]);
    if (used + cost > budget) continue;
    selected.push(message);
    used += cost;
  }
  selected.reverse();
  messages.push(...selected);

  const estimatedInputTokens = estimateMessagesTokens(messages);

  return {
    messages,
    estimatedInputTokens,
    truncated: selected.length < input.history.length,
    droppedMessageCount: input.history.length - selected.length,
  };
}

export { estimateTokens };
