import type { ProviderMessage } from "@/lib/ai/providers/types";

/**
 * Issue #66: build provider history from a branch, excluding empty
 * assistant rows (pre-delta failed/cancelled replies that became the
 * leaf). Partial interrupted/cancelled replies with content are kept;
 * user rows are always kept verbatim.
 */
export function toProviderHistory(
  branch: readonly { role: string; content: string; status?: string }[],
): ProviderMessage[] {
  return branch
    .filter((m) => m.role === "user" || m.role === "assistant")
    .filter((m) => !(m.role === "assistant" && m.content.trim() === ""))
    .map((m) => ({ role: m.role as "user" | "assistant", content: m.content }));
}
