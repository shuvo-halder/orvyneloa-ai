import { describe, expect, it } from "vitest";

import { groupConversations } from "@/lib/chat/grouping";
import {
  appendMockMessage,
  createMockConversation,
  createSeedState,
  deleteMockConversation,
  deriveTitleFromMessage,
  parseMockState,
  reconcileMockStreamingMessages,
  renameMockConversation,
  setMockConversationArchived,
  setMockConversationPinned,
  serializeMockState,
  type MockConversation,
} from "@/lib/chat/mock-store";

const NOW = new Date("2026-12-10T12:00:00Z").getTime();
const DAY = 24 * 60 * 60 * 1000;

function conversation(overrides: Partial<MockConversation> & { id: string }): MockConversation {
  return {
    title: overrides.id,
    selectedModelId: "mock-fast",
    systemPrompt: null,
    isPinned: false,
    archivedAt: null,
    createdAt: NOW,
    updatedAt: NOW,
    lastMessageAt: null,
    messages: [],
    ...overrides,
  };
}

describe("groupConversations", () => {
  it("groups pinned, today, yesterday, and older buckets in order", () => {
    const groups = groupConversations(
      [
        conversation({ id: "old", updatedAt: NOW - 40 * DAY }),
        conversation({ id: "today", updatedAt: NOW - 3600_000 }),
        conversation({ id: "pinned-old", isPinned: true, updatedAt: NOW - 20 * DAY }),
        conversation({ id: "yesterday", updatedAt: NOW - DAY }),
      ],
      { now: NOW },
    );

    expect(groups.map((g) => g.label)).toEqual(["Pinned", "Today", "Yesterday", "Older"]);
    expect(groups[0]?.items.map((c) => c.id)).toEqual(["pinned-old"]);
  });

  it("searches titles and message content case-insensitively", () => {
    const groups = groupConversations(
      [
        conversation({
          id: "a",
          title: "Cooking",
          messages: [
            {
              id: "m1",
              parentId: null,
              role: "user",
              content: "Best biryani recipe?",
              status: "completed",
              providerSlug: null,
              modelKey: null,
              createdAt: NOW,
            },
          ],
        }),
        conversation({ id: "b", title: "Other" }),
      ],
      { query: "BIRYANI", now: NOW },
    );

    expect(groups).toHaveLength(1);
    expect(groups[0]?.items.map((c) => c.id)).toEqual(["a"]);
  });

  it("hides archived unless requested", () => {
    const archived = conversation({ id: "arch", archivedAt: NOW });
    expect(groupConversations([archived], { now: NOW })).toEqual([]);
    expect(groupConversations([archived], { now: NOW, showArchived: true })[0]?.label).toBe(
      "Archived",
    );
  });
});

describe("mock store pure operations", () => {
  it("round-trips serialization and rejects malformed state", () => {
    const state = createSeedState(NOW);
    expect(parseMockState(serializeMockState(state))?.conversations).toHaveLength(2);
    expect(parseMockState("not json")).toBeNull();
    expect(parseMockState('{"version":2}')).toBeNull();
  });

  it("creates, renames, pins, archives, and deletes conversations", () => {
    const seed = createSeedState(NOW);
    const { state: created, conversation: createdConversation } = createMockConversation(
      seed,
      {},
      NOW,
    );
    expect(createdConversation.title).toBe("New chat");

    const renamed = renameMockConversation(created, createdConversation.id, "Renamed");
    expect(renamed.conversations.find((c) => c.id === createdConversation.id)?.title).toBe(
      "Renamed",
    );

    const pinned = setMockConversationPinned(renamed, createdConversation.id, true);
    expect(pinned.conversations.find((c) => c.id === createdConversation.id)?.isPinned).toBe(true);

    const archived = setMockConversationArchived(pinned, createdConversation.id, true);
    expect(
      archived.conversations.find((c) => c.id === createdConversation.id)?.archivedAt,
    ).not.toBeNull();

    const deleted = deleteMockConversation(archived, createdConversation.id);
    expect(deleted.conversations.some((c) => c.id === createdConversation.id)).toBe(false);
  });

  it("derives a title from the first user message and appends messages", () => {
    expect(deriveTitleFromMessage("  hello   world  ")).toBe("hello world");
    expect(deriveTitleFromMessage("   ")).toBe("New chat");

    const seed = createSeedState(NOW);
    const { state: created, conversation } = createMockConversation(seed, {}, NOW);
    const { state: appended, message } = appendMockMessage(created, conversation.id, {
      parentId: null,
      role: "user",
      content: "A very long opening question that should become the title shown in sidebar",
      status: "completed",
      providerSlug: null,
      modelKey: null,
    });

    const stored = appended.conversations.find((c) => c.id === conversation.id);
    expect(stored?.messages).toHaveLength(1);
    expect(stored?.title.length).toBeLessThanOrEqual(61);
    expect(message.content).toContain("opening question");
  });

  it("survives a simulated reload (serialize → parse round-trip)", () => {
    const seed = createSeedState(NOW);
    const { state: created, conversation } = createMockConversation(seed, {}, NOW);
    const { state: withUser } = appendMockMessage(created, conversation.id, {
      parentId: null,
      role: "user",
      content: "Persist me across reloads",
      status: "completed",
      providerSlug: null,
      modelKey: null,
    });
    const { state: withReply } = appendMockMessage(withUser, conversation.id, {
      parentId:
        withUser.conversations.find((c) => c.id === conversation.id)?.messages[0]?.id ?? null,
      role: "assistant",
      content: "Mock reply that must persist",
      status: "completed",
      providerSlug: "mock",
      modelKey: "mock-fast",
    });

    // Simulate a browser reload: only the serialized string survives.
    const reloaded = parseMockState(serializeMockState(withReply));
    const restored = reloaded?.conversations.find((c) => c.id === conversation.id);

    expect(restored?.messages).toHaveLength(2);
    expect(restored?.messages[0]?.content).toBe("Persist me across reloads");
    expect(restored?.messages[1]?.content).toBe("Mock reply that must persist");
    expect(restored?.messages[1]?.parentId).toBe(restored?.messages[0]?.id);
  });

  it("reconciles persisted streaming messages to interrupted (issue #29)", () => {
    const seed = createSeedState(NOW);
    const { state: created, conversation } = createMockConversation(seed, {}, NOW);
    const { state: withUser } = appendMockMessage(created, conversation.id, {
      parentId: null,
      role: "user",
      content: "question",
      status: "completed",
      providerSlug: null,
      modelKey: null,
    });
    const { state: withStuck } = appendMockMessage(withUser, conversation.id, {
      parentId:
        withUser.conversations.find((c) => c.id === conversation.id)?.messages[0]?.id ?? null,
      role: "assistant",
      content: "partial",
      status: "streaming",
      providerSlug: "mock",
      modelKey: "mock-fast",
    });

    const reconciled = reconcileMockStreamingMessages(withStuck, conversation.id);
    const messages = reconciled.conversations.find((c) => c.id === conversation.id)?.messages ?? [];

    expect(messages.map((m) => m.status)).toEqual(["completed", "interrupted"]);
    expect(messages[1]?.content).toBe("partial"); // partial content preserved
    // Other conversations are untouched, and a second pass is a no-op.
    expect(reconciled.conversations.find((c) => c.id !== conversation.id)).toEqual(
      withStuck.conversations.find((c) => c.id !== conversation.id),
    );
    expect(reconcileMockStreamingMessages(reconciled, conversation.id)).toEqual(reconciled);
  });
});
