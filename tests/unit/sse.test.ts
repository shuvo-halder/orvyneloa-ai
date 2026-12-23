import { describe, expect, it } from "vitest";

import {
  consumeChatSseStream,
  parseModelSelection,
  parseSseChunk,
  remapTempMessageIds,
} from "@/lib/chat/sse";

describe("parseSseChunk", () => {
  it("parses complete events and keeps partial rest", () => {
    const input = 'event: delta\ndata: {"text":"hel"}\n\nevent: delta\ndata: {"text":"lo';
    const { events, rest } = parseSseChunk(input);

    expect(events).toEqual([{ event: "delta", data: '{"text":"hel"}' }]);
    expect(rest).toBe('event: delta\ndata: {"text":"lo');
  });

  it("handles CRLF and ignores comment heartbeats", () => {
    const { events, rest } = parseSseChunk(
      ': ping\r\nevent: done\r\ndata: {"status":"completed"}\r\n\r\n',
    );
    expect(events).toHaveLength(1);
    expect(events[0]?.event).toBe("done");
    expect(rest).toBe("");
  });

  it("joins multi-line data", () => {
    const { events } = parseSseChunk("event: delta\ndata: line1\ndata: line2\n\n");
    expect(events[0]?.data).toBe("line1\nline2");
  });
});

describe("remapTempMessageIds (issue #17)", () => {
  it("remaps user and assistant temp ids and fixes parent links", () => {
    const messages = [
      { id: "tmp-user", parentId: "prev" },
      { id: "tmp-asst", parentId: "tmp-user" },
    ];

    const remapped = remapTempMessageIds(messages, {
      tempUserId: "tmp-user",
      realUserId: "real-user",
      currentAssistantId: "tmp-asst",
      realAssistantId: "real-asst",
    });

    expect(remapped).toEqual([
      { id: "real-user", parentId: "prev" },
      { id: "real-asst", parentId: "real-user" },
    ]);
  });

  it("remaps a fallback assistant id on a second message.created", () => {
    const messages = [{ id: "real-asst-1", parentId: "real-user" }];
    const remapped = remapTempMessageIds(messages, {
      tempUserId: "tmp-user",
      realUserId: "real-user",
      currentAssistantId: "real-asst-1",
      realAssistantId: "real-asst-2",
    });
    expect(remapped[0]?.id).toBe("real-asst-2");
  });

  it("leaves messages untouched when server ids are null", () => {
    const messages = [{ id: "tmp-user", parentId: null }];
    expect(
      remapTempMessageIds(messages, {
        tempUserId: "tmp-user",
        realUserId: null,
        currentAssistantId: "tmp-asst",
        realAssistantId: null,
      }),
    ).toEqual(messages);
  });
});

describe("consumeChatSseStream (issue #19)", () => {
  function sseResponse(chunks: string[]): Response {
    const encoder = new TextEncoder();
    const body = new ReadableStream<Uint8Array>({
      start(controller) {
        for (const chunk of chunks) controller.enqueue(encoder.encode(chunk));
        controller.close();
      },
    });
    return new Response(body, {
      status: 200,
      headers: { "content-type": "text/event-stream" },
    });
  }

  it("dispatches created/delta/truncated/done in order across split chunks", async () => {
    const seen: string[] = [];
    await consumeChatSseStream(
      sseResponse([
        'event: message.created\ndata: {"userMessageId":"u1","assistantMessageId":"a1"}\n\n',
        'event: delta\ndata: {"text":"hel"}\n\nevent: del',
        'ta\ndata: {"text":"lo"}\n\n',
        'event: context.truncated\ndata: {"droppedMessageCount":3}\n\n',
        'event: done\ndata: {"status":"completed"}\n\n',
      ]),
      {
        onMessageCreated: (u, a) => seen.push(`created:${u}:${a}`),
        onDelta: (text) => seen.push(`delta:${text}`),
        onContextTruncated: (n) => seen.push(`truncated:${n}`),
        onDone: (status) => seen.push(`done:${status}`),
        onError: (message) => seen.push(`error:${message}`),
      },
    );

    expect(seen).toEqual([
      "created:u1:a1",
      "delta:hel",
      "delta:lo",
      "truncated:3",
      "done:completed",
    ]);
  });

  it("dispatches error events and tolerates malformed payloads", async () => {
    const seen: string[] = [];
    await consumeChatSseStream(
      sseResponse([
        "event: delta\ndata: not-json\n\n",
        'event: error\ndata: {"message":"boom"}\n\n',
      ]),
      {
        onDelta: (text) => seen.push(`delta:${text}`),
        onError: (message) => seen.push(`error:${message}`),
      },
    );

    expect(seen).toEqual(["error:boom"]);
  });

  it("dispatches a trailing unterminated event at EOF (issue #78)", async () => {
    const seen: string[] = [];
    await consumeChatSseStream(
      sseResponse([
        'event: delta\ndata: {"text":"hi"}\n\nevent: done\ndata: {"status":"completed"}',
      ]),
      { onDelta: (text) => seen.push(`delta:${text}`), onDone: (s) => seen.push(`done:${s}`) },
    );
    expect(seen).toEqual(["delta:hi", "done:completed"]);
  });

  it("throws when the response has no body", async () => {
    await expect(consumeChatSseStream(new Response(null, { status: 204 }), {})).rejects.toThrow(
      /stream unavailable/,
    );
  });
});

describe("parseModelSelection", () => {
  it("defaults to mock-fast manual", () => {
    expect(parseModelSelection(null)).toEqual({
      mode: "manual",
      providerSlug: "mock",
      modelKey: "mock-fast",
    });
    expect(parseModelSelection("not json")).toMatchObject({ mode: "manual" });
  });

  it("round-trips auto and manual selections", () => {
    expect(parseModelSelection(JSON.stringify({ mode: "auto" }))).toEqual({ mode: "auto" });
    expect(
      parseModelSelection(
        JSON.stringify({ mode: "manual", providerSlug: "mock", modelKey: "mock-deep" }),
      ),
    ).toEqual({ mode: "manual", providerSlug: "mock", modelKey: "mock-deep" });
  });
});
