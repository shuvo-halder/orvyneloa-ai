import type { MockConversation } from "./mock-store";

export interface ConversationGroup {
  label: string;
  items: MockConversation[];
}

const DAY_MS = 24 * 60 * 60 * 1000;

function startOfDay(timestamp: number): number {
  const date = new Date(timestamp);
  date.setHours(0, 0, 0, 0);
  return date.getTime();
}

function matchesQuery(conversation: MockConversation, query: string): boolean {
  const needle = query.trim().toLowerCase();
  if (!needle) return true;
  if (conversation.title.toLowerCase().includes(needle)) return true;
  return conversation.messages.some((message) => message.content.toLowerCase().includes(needle));
}

function byUpdatedDesc(a: MockConversation, b: MockConversation): number {
  return b.updatedAt - a.updatedAt;
}

/**
 * Group conversations for the sidebar (MN-P03-002).
 * Pinned first, then calendar buckets. Archived conversations are
 * only included when `showArchived` is true.
 */
export function groupConversations(
  conversations: readonly MockConversation[],
  options: { query?: string; showArchived?: boolean; now?: number } = {},
): ConversationGroup[] {
  const now = options.now ?? Date.now();
  const todayStart = startOfDay(now);
  const yesterdayStart = todayStart - DAY_MS;
  const sevenDaysStart = todayStart - 7 * DAY_MS;
  const thirtyDaysStart = todayStart - 30 * DAY_MS;

  const visible = conversations.filter((conversation) => {
    if (!options.showArchived && conversation.archivedAt !== null) return false;
    return matchesQuery(conversation, options.query ?? "");
  });

  const pinned = visible.filter((c) => c.isPinned && c.archivedAt === null);
  const archived = visible.filter((c) => c.archivedAt !== null);
  const rest = visible.filter((c) => !c.isPinned && c.archivedAt === null);

  const buckets: Array<[string, (c: MockConversation) => boolean]> = [
    ["Today", (c) => c.updatedAt >= todayStart],
    ["Yesterday", (c) => c.updatedAt >= yesterdayStart && c.updatedAt < todayStart],
    ["Previous 7 days", (c) => c.updatedAt >= sevenDaysStart && c.updatedAt < yesterdayStart],
    ["Previous 30 days", (c) => c.updatedAt >= thirtyDaysStart && c.updatedAt < sevenDaysStart],
    ["Older", (c) => c.updatedAt < thirtyDaysStart],
  ];

  const groups: ConversationGroup[] = [];
  if (pinned.length > 0) {
    groups.push({ label: "Pinned", items: [...pinned].sort(byUpdatedDesc) });
  }
  for (const [label, predicate] of buckets) {
    const items = rest.filter(predicate).sort(byUpdatedDesc);
    if (items.length > 0) groups.push({ label, items });
  }
  if (options.showArchived && archived.length > 0) {
    groups.push({ label: "Archived", items: [...archived].sort(byUpdatedDesc) });
  }

  return groups;
}
