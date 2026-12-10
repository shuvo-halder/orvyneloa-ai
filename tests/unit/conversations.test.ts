import { describe, expect, it } from "vitest";

import { serializeConversation } from "@/lib/db/repositories/conversations";
import {
  createConversationSchema,
  listConversationsQuerySchema,
  updateConversationSchema,
} from "@/lib/validation/conversations";

const UUID = "11111111-2222-4333-8444-555555555555";

describe("conversation validation schemas", () => {
  it("defaults list query to active conversations with limit 20", () => {
    const parsed = listConversationsQuerySchema.parse({});
    expect(parsed.archived).toBe(false);
    expect(parsed.limit).toBe(20);
  });

  it("rejects out-of-range limits and overlong searches", () => {
    expect(() => listConversationsQuerySchema.parse({ limit: "0" })).toThrow();
    expect(() => listConversationsQuerySchema.parse({ limit: "51" })).toThrow();
    expect(() => listConversationsQuerySchema.parse({ q: "x".repeat(201) })).toThrow();
  });

  it("accepts a valid create payload and rejects bad model ids", () => {
    expect(createConversationSchema.parse({ title: " Hello ", modelId: UUID }).title).toBe("Hello");
    expect(() => createConversationSchema.parse({ modelId: "not-a-uuid" })).toThrow();
  });

  it("requires at least one field on update", () => {
    expect(() => updateConversationSchema.parse({})).toThrow();
    expect(updateConversationSchema.parse({ isPinned: true }).isPinned).toBe(true);
    expect(() => updateConversationSchema.parse({ title: "   " })).toThrow();
  });
});

describe("serializeConversation", () => {
  it("serializes dates to ISO strings and keeps nulls", () => {
    const serialized = serializeConversation({
      id: UUID,
      userId: "user-1",
      title: "Chat",
      selectedModelId: null,
      systemPrompt: null,
      activeLeafMessageId: null,
      isPinned: false,
      pinnedAt: null,
      archivedAt: null,
      lastMessageAt: null,
      createdAt: new Date("2026-12-10T00:00:00.000Z"),
      updatedAt: new Date("2026-12-10T01:00:00.000Z"),
    });

    expect(serialized.createdAt).toBe("2026-12-10T00:00:00.000Z");
    expect(serialized.updatedAt).toBe("2026-12-10T01:00:00.000Z");
    expect(serialized.archivedAt).toBeNull();
    expect(serialized.selectedModelId).toBeNull();
  });
});
