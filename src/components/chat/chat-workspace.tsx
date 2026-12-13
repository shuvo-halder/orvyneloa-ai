"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";

import { Composer } from "@/components/chat/composer";
import { MarkdownMessage } from "@/components/chat/markdown-message";
import { MessageList } from "@/components/chat/message-list";
import { getActivePath, getActivePathTipId, getSiblingPosition } from "@/lib/chat/branching";
import {
  appendMockMessage,
  setMockActiveLeaf,
  updateMockMessage,
  type MockMessage,
} from "@/lib/chat/mock-store";
import { chunkText, mockReplyFor } from "@/lib/chat/mock-stream";
import { formatContextNotice } from "@/lib/chat/context-notice";
import { conversationToMarkdown, exportFilename } from "@/lib/chat/export";
import { parseSseChunk, readModelSelection, remapTempMessageIds } from "@/lib/chat/sse";
import { useMockStore } from "@/lib/chat/use-mock-store";

/**
 * Hybrid Phase 04 workspace:
 * - `mock-*` conversations use the Phase 03 localStorage preview path
 *   (ADR-019; removed once the gateway path is the only path).
 * - All other (database) conversations use POST /api/chat SSE.
 */

function MockChatWorkspace({ conversationId }: { conversationId: string }) {
  const { state, ready, update } = useMockStore();
  const conversation = state.conversations.find((c) => c.id === conversationId);

  const [streamingId, setStreamingId] = useState<string | null>(null);
  const timerRef = useRef<number | null>(null);
  const chunksRef = useRef<string[]>([]);
  const indexRef = useRef(0);

  const stopTimer = useCallback(
    (finalStatus: MockMessage["status"]) => {
      if (timerRef.current !== null) {
        window.clearInterval(timerRef.current);
        timerRef.current = null;
      }
      if (streamingId) {
        update((current) =>
          updateMockMessage(current, conversationId, streamingId, { status: finalStatus }),
        );
        setStreamingId(null);
      }
    },
    [conversationId, streamingId, update],
  );

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearInterval(timerRef.current);
        timerRef.current = null;
      }
    };
  }, []);

  const [editing, setEditing] = useState<{ id: string; draft: string } | null>(null);

  function startMockStream(assistantMessageId: string, prompt: string) {
    chunksRef.current = chunkText(mockReplyFor(prompt), 6);
    indexRef.current = 0;
    setStreamingId(assistantMessageId);

    timerRef.current = window.setInterval(() => {
      const chunks = chunksRef.current;
      const idx = indexRef.current;
      if (idx >= chunks.length) {
        if (timerRef.current !== null) {
          window.clearInterval(timerRef.current);
          timerRef.current = null;
        }
        update((current) =>
          updateMockMessage(current, conversationId, assistantMessageId, {
            status: "completed",
          }),
        );
        setStreamingId(null);
        return;
      }

      indexRef.current = idx + 1;
      const partial = chunks.slice(0, idx + 1).join("");
      update((current) =>
        updateMockMessage(current, conversationId, assistantMessageId, {
          content: partial,
          status: "streaming",
        }),
      );
    }, 60);
  }

  function appendAssistantAndStream(parentUserId: string, prompt: string) {
    let assistantMessageId = "";
    update((current) => {
      const withAssistant = appendMockMessage(current, conversationId, {
        parentId: parentUserId,
        role: "assistant",
        content: "",
        status: "streaming",
        providerSlug: "mock",
        modelKey: "mock-fast",
      });
      assistantMessageId = withAssistant.message.id;
      return withAssistant.state;
    });
    startMockStream(assistantMessageId, prompt);
  }

  function handleSend(content: string) {
    if (!conversation || streamingId) return;

    // Issue #18: parent to the ACTIVE branch tip, not the array-last
    // message — after switching to an older branch, sending must not
    // silently jump to the newest branch's tip.
    const parentId = getActivePathTipId(conversation.messages, conversation.activeLeafId);

    let userMessageId = "";
    let assistantMessageId = "";
    update((current) => {
      const withUser = appendMockMessage(current, conversationId, {
        parentId,
        role: "user",
        content,
        status: "completed",
        providerSlug: null,
        modelKey: null,
      });
      userMessageId = withUser.message.id;

      const withAssistant = appendMockMessage(withUser.state, conversationId, {
        parentId: userMessageId,
        role: "assistant",
        content: "",
        status: "streaming",
        providerSlug: "mock",
        modelKey: "mock-fast",
      });
      assistantMessageId = withAssistant.message.id;
      return withAssistant.state;
    });

    startMockStream(assistantMessageId, content);
  }

  function handleEditSave() {
    if (!conversation || !editing || streamingId) return;
    const target = conversation.messages.find((m) => m.id === editing.id);
    const content = editing.draft.trim();
    if (!target || !content) return;

    let newUserId = "";
    update((current) => {
      const appended = appendMockMessage(current, conversationId, {
        parentId: target.parentId,
        role: "user",
        content,
        status: "completed",
        providerSlug: null,
        modelKey: null,
      });
      newUserId = appended.message.id;
      return appended.state;
    });
    setEditing(null);
    appendAssistantAndStream(newUserId, content);
  }

  function handleRegenerate(message: MockMessage) {
    if (streamingId || !message.parentId) return;
    const parent = conversation?.messages.find((m) => m.id === message.parentId);
    if (!parent) return;
    appendAssistantAndStream(parent.id, parent.content);
  }

  if (!ready) {
    return <MessageList messages={[]} loading />;
  }

  if (!conversation) {
    return (
      <div className="mx-auto flex h-full w-full max-w-3xl flex-col items-start justify-center gap-3 px-4 py-8">
        <h2 className="text-lg font-medium">Conversation not found</h2>
        <p className="text-sm text-muted-foreground">
          This mock conversation does not exist in this browser.
        </p>
        <Link href="/" className="text-sm text-primary underline-offset-4 hover:underline">
          Back to conversations
        </Link>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col">
      <div className="mx-auto mt-3 flex w-[min(100%-2rem,48rem)] items-start justify-between gap-2">
        <p
          role="note"
          className="flex-1 rounded-md bg-muted px-3 py-2 text-xs text-muted-foreground"
        >
          Mock data — development preview. Messages stay in this browser (localStorage); the server
          gateway replaces this path in Phase 04.
        </p>
        <button
          type="button"
          onClick={() => {
            const active = getActivePath(
              conversation.messages,
              conversation.activeLeafId ?? conversation.messages.at(-1)?.id ?? null,
            );
            const md = conversationToMarkdown(
              {
                id: conversation.id,
                title: conversation.title,
                selectedModelId: conversation.selectedModelId,
                systemPrompt: conversation.systemPrompt,
                createdAt: new Date(conversation.createdAt).toISOString(),
                updatedAt: new Date(conversation.updatedAt).toISOString(),
              },
              active.map((m) => ({
                id: m.id,
                parentId: m.parentId,
                role: m.role,
                content: m.content,
                status: m.status,
                providerSlug: m.providerSlug,
                modelKey: m.modelKey,
                errorCategory: null,
                createdAt: new Date(m.createdAt).toISOString(),
              })),
              new Date().toISOString(),
            );
            const blob = new Blob([md], { type: "text/markdown" });
            const url = URL.createObjectURL(blob);
            const anchor = document.createElement("a");
            anchor.href = url;
            anchor.download = exportFilename(conversation, "md");
            anchor.click();
            URL.revokeObjectURL(url);
          }}
          className="shrink-0 rounded-md px-2 py-1 text-xs text-muted-foreground hover:bg-accent hover:text-accent-foreground"
        >
          Export Markdown
        </button>
      </div>
      <MessageList
        messages={getActivePath(
          conversation.messages,
          conversation.activeLeafId ?? conversation.messages.at(-1)?.id ?? null,
        )}
        streaming={streamingId !== null}
        branchControlsFor={(message) =>
          message.role === "assistant" ? getSiblingPosition(conversation.messages, message) : null
        }
        onSwitchBranch={(leafId) => {
          if (streamingId) return;
          update((current) => setMockActiveLeaf(current, conversationId, leafId));
        }}
        onEditUser={(message) => {
          if (streamingId) return;
          setEditing({ id: message.id, draft: message.content });
        }}
        onRegenerate={handleRegenerate}
        renderAssistantContent={(message) => <MarkdownMessage content={message.content} />}
      />
      {editing ? (
        <form
          className="mx-auto flex w-full max-w-3xl flex-col gap-2 border-t border-border px-4 py-3"
          onSubmit={(event) => {
            event.preventDefault();
            handleEditSave();
          }}
        >
          <label htmlFor="mock-edit-message" className="text-sm font-medium">
            Edit message (creates a new branch; original is preserved)
          </label>
          <textarea
            id="mock-edit-message"
            autoFocus
            value={editing.draft}
            onChange={(event) => setEditing({ ...editing, draft: event.target.value })}
            rows={3}
            className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
          />
          <div className="flex gap-2">
            <button
              type="submit"
              disabled={streamingId !== null}
              className="rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground disabled:opacity-50"
            >
              Save and resend
            </button>
            <button
              type="button"
              onClick={() => setEditing(null)}
              className="rounded-md px-3 py-1.5 text-sm hover:bg-accent"
            >
              Cancel
            </button>
          </div>
        </form>
      ) : null}
      <Composer
        onSend={handleSend}
        streaming={streamingId !== null}
        onStop={() => stopTimer("cancelled")}
        placeholder="Message ModelNest (mock)…"
      />
    </div>
  );
}

interface ApiMessage {
  id: string;
  parentMessageId: string | null;
  role: "user" | "assistant" | "system";
  content: string;
  status: MockMessage["status"];
  providerSlug: string | null;
  modelKey: string | null;
  createdAt: string;
}

function RealChatWorkspace({ conversationId }: { conversationId: string }) {
  const [messages, setMessages] = useState<MockMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [contextNotice, setContextNotice] = useState<string | null>(null);
  const [editingReal, setEditingReal] = useState<{ id: string; draft: string } | null>(null);
  const [activeLeafId, setActiveLeafId] = useState<string | null | undefined>(undefined);
  const [streaming, setStreaming] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  const load = useCallback(async () => {
    try {
      const response = await fetch(
        `/api/conversations/${encodeURIComponent(conversationId)}/messages?branch=all`,
      );
      if (!response.ok) throw new Error("load failed");
      const data = (await response.json()) as {
        items: ApiMessage[];
        activeLeafMessageId?: string | null;
      };
      setError(null);
      setActiveLeafId(data.activeLeafMessageId ?? undefined);
      setMessages(
        data.items.map((m) => ({
          id: m.id,
          parentId: m.parentMessageId,
          role: m.role,
          content: m.content,
          status: m.status,
          providerSlug: m.providerSlug,
          modelKey: m.modelKey,
          createdAt: Date.parse(m.createdAt) || Date.now(),
        })),
      );
    } catch {
      setError("Could not load this conversation. The database may be unavailable.");
    } finally {
      setLoading(false);
    }
  }, [conversationId]);

  useEffect(() => {
    // Mount-time fetch of persisted messages (external system sync);
    // state updates occur after the response resolves.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  const displayedMessages = getActivePath(
    messages,
    activeLeafId === undefined ? (messages.at(-1)?.id ?? null) : activeLeafId,
  );

  async function handleSwitchBranch(leafMessageId: string) {
    // Issue #18: never hide the streaming reply by switching branches
    // mid-stream (tokens would keep appending to the hidden branch).
    if (streaming) return;
    const previous = activeLeafId;
    setActiveLeafId(leafMessageId);
    try {
      const response = await fetch(
        `/api/conversations/${encodeURIComponent(conversationId)}/branches`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ leafMessageId }),
        },
      );
      if (!response.ok) throw new Error("branch switch failed");
    } catch {
      setActiveLeafId(previous);
      setError("Could not switch branch. Please try again.");
    }
  }

  async function handleSend(content: string) {
    if (streaming) return;
    const selection = readModelSelection();
    const tempUserId = `tmp-${crypto.randomUUID()}`;
    const tempAssistantId = `tmp-${crypto.randomUUID()}`;
    let assistantId = tempAssistantId;

    setError(null);
    setActiveLeafId(tempAssistantId);
    setMessages((current) => [
      ...current,
      {
        id: tempUserId,
        parentId: displayedMessages.at(-1)?.id ?? null,
        role: "user",
        content,
        status: "completed",
        providerSlug: null,
        modelKey: null,
        createdAt: Date.now(),
      },
      {
        id: tempAssistantId,
        parentId: tempUserId,
        role: "assistant",
        content: "",
        status: "streaming",
        providerSlug: selection.providerSlug ?? "mock",
        modelKey: selection.modelKey ?? "mock-fast",
        createdAt: Date.now(),
      },
    ]);

    const controller = new AbortController();
    abortRef.current = controller;
    setStreaming(true);

    const patchAssistant = (patch: Partial<MockMessage>) => {
      setMessages((current) => current.map((m) => (m.id === assistantId ? { ...m, ...patch } : m)));
    };

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": crypto.randomUUID(),
        },
        body: JSON.stringify({
          conversationId,
          content,
          mode: selection.mode,
          ...(selection.mode === "manual"
            ? { providerSlug: selection.providerSlug, modelKey: selection.modelKey }
            : {}),
        }),
        signal: controller.signal,
      });

      const contentType = response.headers.get("content-type") ?? "";
      if (!response.ok || !contentType.includes("text/event-stream")) {
        let message = "Could not start generation. The server may be unavailable.";
        try {
          const data = (await response.json()) as { error?: { message?: string } };
          if (data?.error?.message) message = data.error.message;
        } catch {
          // Keep the generic message.
        }
        patchAssistant({ status: "failed" });
        setError(message);
        return;
      }

      const reader = response.body?.getReader();
      if (!reader) throw new Error("stream unavailable");
      const decoder = new TextDecoder();
      let buffer = "";

      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const { events, rest } = parseSseChunk(buffer);
        buffer = rest;

        for (const raw of events) {
          let payload: Record<string, unknown> = {};
          try {
            payload = JSON.parse(raw.data) as Record<string, unknown>;
          } catch {
            continue;
          }

          if (raw.event === "message.created") {
            const realUserId =
              typeof payload.userMessageId === "string" ? payload.userMessageId : null;
            const realAssistantId =
              typeof payload.assistantMessageId === "string" ? payload.assistantMessageId : null;
            // Remap BOTH temp ids (issue #17): the user temp id (so
            // Edit targets the real row) and whichever assistant id
            // the streaming bubble currently has (temp, first-attempt
            // real, then fallback real).
            setMessages((current) =>
              remapTempMessageIds(current, {
                tempUserId,
                realUserId,
                currentAssistantId: assistantId,
                realAssistantId,
              }),
            );
            if (realAssistantId) assistantId = realAssistantId;
          } else if (raw.event === "delta" && typeof payload.text === "string") {
            const delta = payload.text;
            setMessages((current) =>
              current.map((m) => (m.id === assistantId ? { ...m, content: m.content + delta } : m)),
            );
          } else if (raw.event === "context.truncated") {
            const dropped =
              typeof payload.droppedMessageCount === "number" ? payload.droppedMessageCount : 0;
            setContextNotice(formatContextNotice(dropped));
          } else if (raw.event === "error") {
            setError(typeof payload.message === "string" ? payload.message : "Generation failed.");
          } else if (raw.event === "done") {
            const status = payload.status;
            if (
              status === "completed" ||
              status === "cancelled" ||
              status === "interrupted" ||
              status === "failed"
            ) {
              patchAssistant({ status });
            }
          }
        }
      }
    } catch {
      if (controller.signal.aborted) {
        patchAssistant({ status: "cancelled" });
      } else {
        patchAssistant({ status: "failed" });
        setError("Generation was interrupted. Please retry.");
      }
    } finally {
      setStreaming(false);
      abortRef.current = null;
    }
  }

  function handleStop() {
    abortRef.current?.abort();
  }

  async function handleSummarize() {
    if (streaming) return;
    try {
      const response = await fetch(
        `/api/conversations/${encodeURIComponent(conversationId)}/summaries`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({}),
        },
      );
      if (!response.ok) {
        let message = "Summarization is unavailable.";
        try {
          const data = (await response.json()) as { error?: { message?: string } };
          if (data?.error?.message) message = data.error.message;
        } catch {
          // Keep generic message.
        }
        setError(message);
        return;
      }
      setContextNotice(
        "Extractive summary saved. Older messages will be represented by it in future requests; originals remain stored.",
      );
    } catch {
      setError("Could not create a summary. Please try again.");
    }
  }

  async function drainSse(response: Response): Promise<void> {
    // Edit/regenerate on the real path: drain the SSE stream to
    // completion (server persists checkpoints), then reload. An
    // incremental reader is shared with handleSend for new turns.
    if (!response.ok || !response.body) throw new Error("request failed");
    const reader = response.body.getReader();
    for (;;) {
      const { done } = await reader.read();
      if (done) break;
    }
  }

  async function handleEditSaveReal() {
    if (!editingReal || streaming) return;
    const content = editingReal.draft.trim();
    if (!content) return;
    setStreaming(true);
    setError(null);
    try {
      const response = await fetch(`/api/messages/${encodeURIComponent(editingReal.id)}/edit`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content, clientRequestId: crypto.randomUUID() }),
      });
      if (
        !response.ok ||
        !(response.headers.get("content-type") ?? "").includes("text/event-stream")
      ) {
        throw new Error("edit failed");
      }
      await drainSse(response);
      setEditingReal(null);
      await load();
    } catch {
      setError("Could not save the edited message. Please try again.");
    } finally {
      setStreaming(false);
    }
  }

  async function handleRegenerateReal(message: MockMessage) {
    if (streaming) return;
    setStreaming(true);
    setError(null);
    try {
      const response = await fetch(`/api/messages/${encodeURIComponent(message.id)}/regenerate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ clientRequestId: crypto.randomUUID() }),
      });
      if (
        !response.ok ||
        !(response.headers.get("content-type") ?? "").includes("text/event-stream")
      ) {
        throw new Error("regenerate failed");
      }
      await drainSse(response);
      await load();
    } catch {
      setError("Could not regenerate the response. Please try again.");
    } finally {
      setStreaming(false);
    }
  }

  async function handleResetContext() {
    if (streaming) return;
    if (
      !window.confirm(
        "Reset context? Older messages stay saved in this conversation, but the provider will no longer receive them as context.",
      )
    ) {
      return;
    }
    try {
      const response = await fetch(
        `/api/conversations/${encodeURIComponent(conversationId)}/context/reset`,
        { method: "POST" },
      );
      if (!response.ok) throw new Error("reset failed");
      setContextNotice(null);
      setLoading(true);
      await load();
    } catch {
      setError("Could not reset context. Please try again.");
    }
  }

  return (
    <div className="flex h-full flex-col">
      {contextNotice ? (
        <p
          role="note"
          className="mx-auto mt-3 w-[min(100%-2rem,48rem)] rounded-md bg-muted px-3 py-2 text-xs text-muted-foreground"
        >
          {contextNotice}{" "}
          <button
            type="button"
            onClick={() => void handleResetContext()}
            className="font-medium text-primary underline-offset-4 hover:underline"
          >
            Reset context
          </button>
        </p>
      ) : (
        <div className="mx-auto mt-3 flex w-[min(100%-2rem,48rem)] flex-wrap items-center justify-end gap-1">
          <a
            href={`/api/conversations/${encodeURIComponent(conversationId)}/export?format=markdown`}
            download
            className="rounded-md px-2 py-1 text-xs text-muted-foreground hover:bg-accent hover:text-accent-foreground"
          >
            Export Markdown
          </a>
          <a
            href={`/api/conversations/${encodeURIComponent(conversationId)}/export?format=json`}
            download
            className="rounded-md px-2 py-1 text-xs text-muted-foreground hover:bg-accent hover:text-accent-foreground"
          >
            Export JSON
          </a>
          <button
            type="button"
            onClick={() => void handleSummarize()}
            disabled={streaming}
            className="rounded-md px-2 py-1 text-xs text-muted-foreground hover:bg-accent hover:text-accent-foreground disabled:opacity-50"
          >
            Summarize older context
          </button>
          <button
            type="button"
            onClick={() => void handleResetContext()}
            disabled={streaming}
            className="rounded-md px-2 py-1 text-xs text-muted-foreground hover:bg-accent hover:text-accent-foreground disabled:opacity-50"
          >
            Reset context
          </button>
        </div>
      )}
      <MessageList
        messages={displayedMessages}
        loading={loading}
        error={error}
        streaming={streaming}
        onRetry={() => {
          setLoading(true);
          void load();
        }}
        branchControlsFor={(message) =>
          message.role === "assistant" ? getSiblingPosition(messages, message) : null
        }
        onSwitchBranch={(leafId) => void handleSwitchBranch(leafId)}
        onEditUser={(message) => {
          if (streaming) return;
          setEditingReal({ id: message.id, draft: message.content });
        }}
        onRegenerate={(message) => void handleRegenerateReal(message)}
        renderAssistantContent={(message) => <MarkdownMessage content={message.content} />}
      />
      {editingReal ? (
        <form
          className="mx-auto flex w-full max-w-3xl flex-col gap-2 border-t border-border px-4 py-3"
          onSubmit={(event) => {
            event.preventDefault();
            void handleEditSaveReal();
          }}
        >
          <label htmlFor="real-edit-message" className="text-sm font-medium">
            Edit message (creates a new branch; original is preserved)
          </label>
          <textarea
            id="real-edit-message"
            autoFocus
            value={editingReal.draft}
            onChange={(event) => setEditingReal({ ...editingReal, draft: event.target.value })}
            rows={3}
            className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
          />
          <div className="flex gap-2">
            <button
              type="submit"
              disabled={streaming}
              className="rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground disabled:opacity-50"
            >
              Save and resend
            </button>
            <button
              type="button"
              onClick={() => setEditingReal(null)}
              className="rounded-md px-3 py-1.5 text-sm hover:bg-accent"
            >
              Cancel
            </button>
          </div>
        </form>
      ) : null}
      <Composer
        onSend={handleSend}
        streaming={streaming}
        onStop={handleStop}
        placeholder="Message Orvyneloa…"
      />
    </div>
  );
}

export function ChatWorkspace({ conversationId }: { conversationId: string }) {
  if (conversationId.startsWith("mock-")) {
    return <MockChatWorkspace conversationId={conversationId} />;
  }
  return <RealChatWorkspace conversationId={conversationId} />;
}
