/**
 * Minimal Server-Sent Events parsing for the chat client (MN-P04-008).
 * Pure and unit-tested: handles chunks split across network reads.
 */

export interface RawSseEvent {
  event: string;
  data: string;
}

export function parseSseChunk(buffer: string): { events: RawSseEvent[]; rest: string } {
  const normalized = buffer.replace(/\r\n/g, "\n");
  const parts = normalized.split("\n\n");
  const rest = parts.pop() ?? "";
  const events: RawSseEvent[] = [];

  for (const part of parts) {
    let eventName = "message";
    const dataLines: string[] = [];
    for (const line of part.split("\n")) {
      if (line.startsWith("event:")) eventName = line.slice(6).trim();
      else if (line.startsWith("data:")) dataLines.push(line.slice(5).trim());
      // Comments (`: ...` heartbeats) are ignored.
    }
    if (dataLines.length > 0) {
      events.push({ event: eventName, data: dataLines.join("\n") });
    }
  }

  return { events, rest };
}

export interface RemappableMessage {
  id: string;
  parentId: string | null;
}

/**
 * Remap optimistic temp IDs to server IDs on `message.created`
 * (issue #17): both the user temp id and whichever assistant id is
 * currently streaming (temp, first-attempt real, or fallback real)
 * are replaced, and child parent links follow the user remap.
 * Pure + unit-tested.
 */
export function remapTempMessageIds<T extends RemappableMessage>(
  messages: readonly T[],
  remap: {
    tempUserId: string;
    realUserId: string | null;
    currentAssistantId: string;
    realAssistantId: string | null;
  },
): T[] {
  return messages.map((message) => {
    let next = message;
    if (remap.realUserId && next.id === remap.tempUserId) {
      next = { ...next, id: remap.realUserId };
    }
    if (remap.realAssistantId && next.id === remap.currentAssistantId) {
      next = { ...next, id: remap.realAssistantId };
    }
    if (remap.realUserId && next.parentId === remap.tempUserId) {
      next = { ...next, parentId: remap.realUserId };
    }
    return next;
  });
}

export interface ChatStreamHandlers {
  onMessageCreated?: (realUserId: string | null, realAssistantId: string | null) => void;
  onDelta?: (text: string) => void;
  onDone?: (status: string) => void;
  onError?: (message: string) => void;
  onContextTruncated?: (droppedMessageCount: number) => void;
}

/**
 * Shared SSE reader for send / edit / regenerate (issue #19).
 * Drains a `/api/chat`-style event stream and dispatches parsed
 * events to the handlers, so every streaming action gets the same
 * incremental rendering and AbortController behaviour. Aborting the
 * fetch rejects the pending `reader.read()` and propagates here.
 */
export async function consumeChatSseStream(
  response: Response,
  handlers: ChatStreamHandlers,
): Promise<void> {
  const reader = response.body?.getReader();
  if (!reader) throw new Error("stream unavailable");
  const decoder = new TextDecoder();
  let buffer = "";

  const dispatch = (events: RawSseEvent[]) => {
    for (const raw of events) {
      let payload: Record<string, unknown> = {};
      try {
        payload = JSON.parse(raw.data) as Record<string, unknown>;
      } catch {
        continue;
      }

      if (raw.event === "message.created") {
        handlers.onMessageCreated?.(
          typeof payload.userMessageId === "string" ? payload.userMessageId : null,
          typeof payload.assistantMessageId === "string" ? payload.assistantMessageId : null,
        );
      } else if (raw.event === "delta" && typeof payload.text === "string") {
        handlers.onDelta?.(payload.text);
      } else if (raw.event === "context.truncated") {
        handlers.onContextTruncated?.(
          typeof payload.droppedMessageCount === "number" ? payload.droppedMessageCount : 0,
        );
      } else if (raw.event === "error") {
        handlers.onError?.(
          typeof payload.message === "string" ? payload.message : "Generation failed.",
        );
      } else if (raw.event === "done" && typeof payload.status === "string") {
        handlers.onDone?.(payload.status);
      }
    }
  };

  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const { events, rest } = parseSseChunk(buffer);
    buffer = rest;
    dispatch(events);
  }

  // Issue #78: flush the decoder and dispatch a trailing
  // unterminated event instead of silently dropping it at EOF.
  buffer += decoder.decode();
  if (buffer.trim()) {
    dispatch(parseSseChunk(buffer + "\n\n").events);
  }
}

export interface ModelSelection {
  mode: "manual" | "auto";
  providerSlug?: string;
  modelKey?: string;
}

export const MODEL_SELECTION_STORAGE_KEY = "orvyneloa.modelSelection";

export function parseModelSelection(raw: string | null): ModelSelection {
  if (!raw) return { mode: "manual", providerSlug: "mock", modelKey: "mock-fast" };
  try {
    const parsed = JSON.parse(raw) as ModelSelection;
    if (parsed.mode === "auto") return { mode: "auto" };
    if (parsed.providerSlug && parsed.modelKey) {
      return { mode: "manual", providerSlug: parsed.providerSlug, modelKey: parsed.modelKey };
    }
  } catch {
    // Fall through to the mock default.
  }
  return { mode: "manual", providerSlug: "mock", modelKey: "mock-fast" };
}

export function readModelSelection(): ModelSelection {
  try {
    return parseModelSelection(window.localStorage.getItem(MODEL_SELECTION_STORAGE_KEY));
  } catch {
    return parseModelSelection(null);
  }
}

export function writeModelSelection(selection: ModelSelection) {
  try {
    window.localStorage.setItem(MODEL_SELECTION_STORAGE_KEY, JSON.stringify(selection));
  } catch {
    // Non-fatal.
  }
}
