/**
 * Branch path helpers (MN-P05-004). Pure functions over any message
 * shape carrying id + parentId, shared by mock and API messages.
 * Deterministic: parent-chain walking with cycle/missing guards.
 */

export interface BranchableMessage {
  id: string;
  parentId: string | null;
}

/** Walk leaf → root and return the path in chronological order. */
export function getActivePath<T extends BranchableMessage>(
  messages: readonly T[],
  leafId: string | null | undefined,
): T[] {
  if (!leafId) return [];
  const byId = new Map(messages.map((m) => [m.id, m]));
  const path: T[] = [];
  const seen = new Set<string>();
  let cursor: T | undefined = byId.get(leafId);

  while (cursor && !seen.has(cursor.id)) {
    seen.add(cursor.id);
    path.push(cursor);
    cursor = cursor.parentId ? byId.get(cursor.parentId) : undefined;
  }

  return path.reverse();
}

/**
 * Tip of the currently displayed branch (issue #18): the last message
 * on the active path, NOT the array-last message across all branches.
 * Falls back to the array-last message only when no leaf is set.
 * Returns null for an empty conversation or a dangling leaf id.
 */
export function getActivePathTipId<T extends BranchableMessage>(
  messages: readonly T[],
  leafId: string | null | undefined,
): string | null {
  const effectiveLeaf = leafId ?? messages.at(-1)?.id ?? null;
  if (!effectiveLeaf) return null;
  return getActivePath(messages, effectiveLeaf).at(-1)?.id ?? null;
}

export interface SiblingPosition {
  index: number;
  total: number;
  previousId: string | null;
  nextId: string | null;
}

/** Position of a message among messages sharing the same parent. */
export function getSiblingPosition<T extends BranchableMessage>(
  messages: readonly T[],
  message: T,
): SiblingPosition {
  const siblings = messages.filter((m) => m.parentId === message.parentId);
  const index = siblings.findIndex((m) => m.id === message.id);
  return {
    index: Math.max(0, index),
    total: siblings.length,
    previousId: index > 0 ? (siblings[index - 1]?.id ?? null) : null,
    nextId: index >= 0 && index < siblings.length - 1 ? (siblings[index + 1]?.id ?? null) : null,
  };
}
