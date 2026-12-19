import { describe, expect, it } from "vitest";

import {
  EXPORT_PAGE_SIZE,
  accountExportConversationChunk,
  conversationToJson,
  conversationToMarkdown,
  escapeJsonString,
  exportFilename,
  joinJsonChunks,
  slugifyTitle,
  type ExportConversation,
  type ExportMessage,
} from "@/lib/chat/export";

const CONVERSATION: ExportConversation = {
  id: "11111111-2222-4333-8444-555555555555",
  title: "My Chat: Hello, World!",
  selectedModelId: null,
  systemPrompt: "Be concise.",
  createdAt: "2026-12-10T00:00:00.000Z",
  updatedAt: "2026-12-10T01:00:00.000Z",
};

const MESSAGES: ExportMessage[] = [
  {
    id: "m1",
    parentId: null,
    role: "user",
    content: "first question",
    status: "completed",
    providerSlug: null,
    modelKey: null,
    errorCategory: null,
    createdAt: "2026-12-10T00:00:00.000Z",
  },
  {
    id: "m2",
    parentId: "m1",
    role: "assistant",
    content: "answer",
    status: "completed",
    providerSlug: "mock",
    modelKey: "mock-fast",
    errorCategory: null,
    createdAt: "2026-12-10T00:01:00.000Z",
  },
  {
    id: "m3",
    parentId: "m1",
    role: "assistant",
    content: "old branch answer",
    status: "completed",
    providerSlug: "mock",
    modelKey: "mock-deep",
    errorCategory: null,
    createdAt: "2026-12-10T00:02:00.000Z",
  },
];

describe("export formatting (MN-P05-006)", () => {
  it("slugifies titles safely for filenames", () => {
    expect(slugifyTitle("My Chat: Hello, World!")).toBe("my-chat-hello-world");
    expect(slugifyTitle("!!!")).toBe("conversation");
    expect(exportFilename(CONVERSATION, "md")).toBe("orvyneloa-my-chat-hello-world-11111111.md");
    expect(exportFilename(CONVERSATION, "json")).toContain(".json");
  });

  it("markdown export renders only the active path given to it with attribution", () => {
    const md = conversationToMarkdown(
      CONVERSATION,
      MESSAGES.slice(0, 2),
      "2026-12-10T02:00:00.000Z",
    );

    expect(md).toContain("# My Chat: Hello, World!");
    expect(md).toContain("## User");
    expect(md).toContain("## Assistant (mock · mock-fast)");
    expect(md).toContain("answer");
    expect(md).not.toContain("old branch answer");
    expect(md).toContain("Be concise.");
  });

  it("json export contains the complete tree with whitelist fields only", () => {
    const json = conversationToJson(CONVERSATION, MESSAGES, "2026-12-10T02:00:00.000Z");
    const parsed = JSON.parse(json) as {
      format: string;
      version: number;
      conversation: Record<string, unknown>;
      messages: Array<Record<string, unknown>>;
    };

    expect(parsed.format).toBe("orvyneloa.conversation");
    expect(parsed.version).toBe(1);
    expect(parsed.messages).toHaveLength(3);
    expect(parsed.messages[2]).toMatchObject({ parentId: "m1", modelKey: "mock-deep" });

    const keys = Object.keys(parsed.messages[0] ?? {}).sort();
    expect(keys).toEqual(
      [
        "content",
        "createdAt",
        "errorCategory",
        "id",
        "modelKey",
        "parentId",
        "providerSlug",
        "role",
        "status",
      ].sort(),
    );
    expect(json).not.toContain("idempotency");
    expect(json).not.toContain("searchVector");
    expect(json).not.toContain("password");
  });

  it("marks non-completed statuses in markdown", () => {
    const md = conversationToMarkdown(
      CONVERSATION,
      [{ ...MESSAGES[1]!, status: "interrupted" }],
      "2026-12-10T02:00:00.000Z",
    );
    expect(md).toContain("_(status: interrupted)_");
  });
});

describe("streaming export helpers (issue #31)", () => {
  it("exports a sane page size", () => {
    expect(EXPORT_PAGE_SIZE).toBe(500);
  });

  it("joinJsonChunks skips undefined and joins with commas", () => {
    expect(joinJsonChunks(["a", undefined, "b"])).toBe("a,b");
    expect(joinJsonChunks([])).toBe("");
    expect(joinJsonChunks([undefined])).toBe("");
  });

  it("accountExportConversationChunk embeds messages and stays valid JSON", () => {
    const chunk = accountExportConversationChunk({
      conversation: { id: "c1", title: "T" },
      messages: [{ id: "m1" }, { id: "m2" }],
    });
    expect(chunk).toBeDefined();
    expect(JSON.parse(chunk!)).toEqual({
      id: "c1",
      title: "T",
      messages: [{ id: "m1" }, { id: "m2" }],
    });
  });

  it("accountExportConversationChunk handles empty messages", () => {
    const chunk = accountExportConversationChunk({
      conversation: { id: "c1" },
      messages: [],
    });
    expect(JSON.parse(chunk!)).toEqual({ id: "c1", messages: [] });
  });

  it("escapeJsonString round-trips through JSON.parse", () => {
    const tricky = 'quote " back\\slash newline\n tab\t';
    expect(JSON.parse(`"${escapeJsonString(tricky)}"`)).toBe(tricky);
  });
});
