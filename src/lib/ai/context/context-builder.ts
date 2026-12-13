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
  /**
   * Optional extractive summary of an older segment already removed
   * from `history` by the caller (MN-P05-003). Included only when it
   * fits the remaining budget; originals stay stored regardless.
   */
  summary?: string | null;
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

  if (input.summary?.trim()) {
    const summaryMessage: ProviderMessage = {
      role: "system",
      content: `[Earlier conversation summary]\n${input.summary}`,
    };
    const cost = estimateMessagesTokens([summaryMessage]);
    if (used + cost <= budget) {
      messages.push(summaryMessage);
      used += cost;
    }
  }

  // Newest-first selection of a contiguous suffix within the remaining
  // budget, then restore chronological order. The first message that
  // does not fit ends selection (older messages are never cherry-picked
  // past a gap). The full history stays in the database untouched.
  const selected: ProviderMessage[] = [];
  for (let i = input.history.length - 1; i >= 0; i--) {
    const message = input.history[i] as ProviderMessage;
    const cost = estimateMessagesTokens([message]);
    if (used + cost > budget) break;
    selected.push(message);
    used += cost;
  }
  // The newest message must never be silently dropped (issue #10):
  // if even it does not fit, fail loudly instead of sending a context
  // without the user's current question.
  if (input.history.length > 0 && selected.length === 0) {
    throw new ContextTooLargeError(
      "The latest message does not fit within the model context budget.",
    );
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

export interface ResolveContextLimitsInput {
  modelContextWindow: number;
  modelMaxOutputTokens?: number | null;
  userContextLimit?: number | null;
  userMaxOutputTokens?: number | null;
  safetyMarginTokens?: number;
}

export interface ResolvedContextLimits {
  contextLimit: number;
  maxOutputTokens: number;
  safetyMarginTokens: number;
}

/**
 * Clamp user-configured limits to the model's hard limits while
 * guaranteeing a positive input budget after output reservation and
 * the safety margin. Throws ContextTooLargeError when impossible.
 */
export function resolveContextLimits(input: ResolveContextLimitsInput): ResolvedContextLimits {
  const safetyMarginTokens = input.safetyMarginTokens ?? 512;
  const contextLimit = Math.min(
    input.userContextLimit ?? input.modelContextWindow,
    input.modelContextWindow,
  );
  const requestedMaxOutput = input.userMaxOutputTokens ?? input.modelMaxOutputTokens ?? 2048;
  const modelCap = input.modelMaxOutputTokens ?? requestedMaxOutput;
  const affordableMaxOutput = contextLimit - safetyMarginTokens - 1;
  const maxOutputTokens = Math.min(requestedMaxOutput, modelCap, affordableMaxOutput);

  if (contextLimit <= 0 || maxOutputTokens <= 0) {
    throw new ContextTooLargeError(
      "Context limit leaves no room for output tokens and safety margin.",
    );
  }

  return { contextLimit, maxOutputTokens, safetyMarginTokens };
}
