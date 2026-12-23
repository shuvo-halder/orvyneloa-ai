"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";

import { Composer } from "@/components/chat/composer";
import { MarkdownMessage } from "@/components/chat/markdown-message";
import { MessageList } from "@/components/chat/message-list";
import { getActivePath, getActivePathTipId, getSiblingPosition } from "@/lib/chat/branching";
import {
  appendMockMessage,
  reconcileMockStreamingMessages,
  setMockActiveLeaf,
  updateMockMessage,
  type MockMessage,
} from "@/lib/chat/mock-store";
import { chunkText, mockReplyFor } from "@/lib/chat/mock-stream";
import { formatContextNotice } from "@/lib/chat/context-notice";
import { conversationToMarkdown, exportFilename } from "@/lib/chat/export";
import { downloadBlob } from "@/lib/chat/download";
import { consumeChatSseStream, readModelSelection, remapTempMessageIds } from "@/lib/chat/sse";
import { useMockStore } from "@/lib/chat/use-mock-store";

/**
 * Hybrid Phase 04 workspace:
 * - `mock-*` conversations use the Phase 03 localStorage preview path
 *   (ADR-019; removed once the gateway path is the only path).
 * - All other (database) conversations use POST /api/chat SSE.
 */

/**
 * Abort the in-flight real stream, if any (issue #53). Called on
 * unmount / conversation change so generation cannot outlive the
 * workspace that owns its Stop button and state closures.
 */
export function abortActiveStream(ref: { current: AbortController | null }): void {
  ref.current?.abort();
  ref.current = null;
}

function MockChatWorkspace({ conversationId }: { conversationId: string }) {
  const { state, ready, update } = useMockStore();
  const conversation = state.conversations.find((c) => c.id === conversationId);

  const [streamingId, setStreamingId] = useState<string | null>(null);
  const streamingIdRef = useRef<string | null>(null);
  const timerRef = useRef<number | null>(null);
  const chunksRef = useRef<string[]>([]);
  const indexRef = useRef(0);

  function setActiveStreamingId(id: string | null) {
    streamingIdRef.current = id;
    setStreamingId(id);
  }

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
        setActiveStreamingId(null);
      }
    },
    [conversationId, streamingId, update],
  );

  // Issue #29: reconcile any `streaming` status persisted by a
  // previous mount/session to `interrupted` exactly once on mount —
  // the interval feeding it is gone, so it can never complete.
  const reconciledRef = useRef(false);
  useEffect(() => {
    if (!ready || reconciledRef.current) return;
    reconciledRef.current = true;
    update((current) => reconcileMockStreamingMessages(current, conversationId));
  }, [ready, conversationId, update]);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearInterval(timerRef.current);
        timerRef.current = null;
      }
      // Issue #29: unmounting mid-stream marks the bubble cancelled
      // in persistent storage instead of leaving it `streaming`.
      const interruptedId = streamingIdRef.current;
      if (interruptedId) {
        streamingIdRef.current = null;
        setStreamingId(null);
        update((current) =>
          updateMockMessage(current, conversationId, interruptedId, { status: "cancelled" }),
        );
      }
    };
  }, [conversationId, update]);

  const [editing, setEditing] = useState<{ id: string; draft: string } | null>(null);

  function startMockStream(assistantMessageId: string, prompt: string) {
    chunksRef.current = chunkText(mockReplyFor(prompt), 6);
    indexRef.current = 0;
    setActiveStreamingId(assistantMessageId);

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
        setActiveStreamingId(null);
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
            downloadBlob(blob, exportFilename(conversation, "md"));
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
        placeholder="Message Orvyneloa (mock)…"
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
  // Issue #30: only show the Summarize control when summarization is
  // enabled in settings (the API 422s otherwise — a doomed button).
  const [summarizationEnabled, setSummarizationEnabled] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  // Live-E2E race (issue #33): a slow initial load resolving AFTER a
  // send replaced messages/activeLeaf with the pre-send snapshot
  // (leaf null -> empty path, reply invisible despite DB completion).
  // Only the latest load may apply; sends invalidate in-flight loads.
  const loadSeqRef = useRef(0);

  // Issue #53: abort on unmount or conversation change. With the
  // key={conversationId} remount this fires for the old conversation
  // before the new workspace mounts.
  useEffect(() => {
    return () => abortActiveStream(abortRef);
  }, [conversationId]);

  const load = useCallback(
    async (options?: { reconcileStreaming?: boolean }) => {
      const seq = ++loadSeqRef.current;
      try {
        const response = await fetch(
          `/api/conversations/${encodeURIComponent(conversationId)}/messages?branch=all`,
        );
        if (seq !== loadSeqRef.current) return; // superseded by a send/newer load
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
            // Issue #29: after an abnormal stream termination the DB
            // may still say `streaming` (server died mid-turn); show
            // it as interrupted locally instead of generating forever.
            status:
              options?.reconcileStreaming && m.status === "streaming" ? "interrupted" : m.status,
            providerSlug: m.providerSlug,
            modelKey: m.modelKey,
            createdAt: Date.parse(m.createdAt) || Date.now(),
          })),
        );
      } catch {
        if (seq === loadSeqRef.current) {
          setError("Could not load this conversation. The database may be unavailable.");
        }
      } finally {
        if (seq === loadSeqRef.current) setLoading(false);
      }
    },
    [conversationId],
  );

  useEffect(() => {
    // Mount-time fetch of persisted messages (external system sync);
    // state updates occur after the response resolves.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const response = await fetch("/api/settings");
        if (!response.ok) return;
        const data = (await response.json()) as { summarizationEnabled?: boolean };
        if (!cancelled && data.summarizationEnabled === true) {
          setSummarizationEnabled(true);
        }
      } catch {
        // Settings unavailable: control stays hidden (fail-closed).
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const displayedMessages = getActivePath(
    messages,
    activeLeafId === undefined || activeLeafId === null
      ? (messages.at(-1)?.id ?? null)
      : activeLeafId,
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
    // Issue #62: never send while the initial load is in flight —
    // its replace would swallow the optimistic/streamed reply.
    if (streaming || loading) return;
    loadSeqRef.current += 1;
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

      // Shared abortable reader (issue #19): same incremental-render
      // path as edit/regenerate below.
      let doneReceived = false;
      await consumeChatSseStream(response, {
        onMessageCreated: (realUserId, realAssistantId) => {
          // Remap BOTH temp ids (issue #17): the user temp id (so
          // Edit targets the real row) and whichever assistant id
          // the streaming bubble currently has (temp, first-attempt
          // real, then fallback real).
          // Capture BEFORE reassigning assistantId below: the state
          // updater runs later and would otherwise read the new
          // real id, so the temp bubble would never match/remap and
          // the displayed path would go empty (live E2E, issue #33).
          const currentAssistantId = assistantId;
          setMessages((current) =>
            remapTempMessageIds(current, {
              tempUserId,
              realUserId,
              currentAssistantId,
              realAssistantId,
            }),
          );
          if (realAssistantId) {
            assistantId = realAssistantId;
            // Keep the displayed leaf pointing at the (remapped)
            // streaming bubble, not the stale temp id.
            setActiveLeafId(realAssistantId);
          }
        },
        onDelta: (delta) => {
          setMessages((current) =>
            current.map((m) => (m.id === assistantId ? { ...m, content: m.content + delta } : m)),
          );
        },
        onContextTruncated: (dropped) => setContextNotice(formatContextNotice(dropped)),
        onError: (message) => setError(message),
        onDone: (status) => {
          doneReceived = true;
          if (
            status === "completed" ||
            status === "cancelled" ||
            status === "interrupted" ||
            status === "failed"
          ) {
            patchAssistant({ status });
          }
        },
      });

      // Issue #29: a cleanly closed stream with NO done event is
      // abnormal — reload authoritative state (reconciling any
      // still-`streaming` row to interrupted locally) instead of
      // leaving the bubble in "Generating…" forever.
      if (!doneReceived) {
        await load({ reconcileStreaming: true });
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

  /**
   * Shared abortable incremental stream for edit/regenerate
   * (issue #19): wires the composer Stop button to the fetch via
   * `abortRef`, renders deltas as they arrive into the optimistic
   * streaming bubble, remaps temp ids on `message.created`, and
   * reports whether the stream drained to completion.
   */
  async function runBranchStream(opts: {
    url: string;
    body: string;
    tempUserId: string;
    tempAssistantId: string;
    failureMessage: string;
  }): Promise<"drained" | "aborted" | "failed"> {
    loadSeqRef.current += 1;
    let assistantId = opts.tempAssistantId;
    const patchAssistant = (patch: Partial<MockMessage>) => {
      setMessages((current) => current.map((m) => (m.id === assistantId ? { ...m, ...patch } : m)));
    };

    const controller = new AbortController();
    abortRef.current = controller;
    setStreaming(true);
    setError(null);

    try {
      const response = await fetch(opts.url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: opts.body,
        signal: controller.signal,
      });
      if (
        !response.ok ||
        !(response.headers.get("content-type") ?? "").includes("text/event-stream")
      ) {
        throw new Error("stream failed");
      }

      let doneReceived = false;
      await consumeChatSseStream(response, {
        onMessageCreated: (realUserId, realAssistantId) => {
          const currentAssistantId = assistantId;
          setMessages((current) =>
            remapTempMessageIds(current, {
              tempUserId: opts.tempUserId,
              realUserId,
              currentAssistantId,
              realAssistantId,
            }),
          );
          if (realAssistantId) {
            assistantId = realAssistantId;
            setActiveLeafId(realAssistantId);
          }
        },
        onDelta: (delta) => {
          setMessages((current) =>
            current.map((m) => (m.id === assistantId ? { ...m, content: m.content + delta } : m)),
          );
        },
        onContextTruncated: (dropped) => setContextNotice(formatContextNotice(dropped)),
        onError: (message) => setError(message),
        onDone: (status) => {
          doneReceived = true;
          if (
            status === "completed" ||
            status === "cancelled" ||
            status === "interrupted" ||
            status === "failed"
          ) {
            patchAssistant({ status });
          }
        },
      });
      // Issue #29: stream closed without `done` = abnormal end.
      // Patch locally now; callers reload with reconcileStreaming so
      // a still-`streaming` DB row cannot resurrect "Generating…".
      if (!doneReceived) {
        patchAssistant({ status: "interrupted" });
        return "aborted";
      }
      return "drained";
    } catch {
      if (controller.signal.aborted) {
        patchAssistant({ status: "cancelled" });
        return "aborted";
      }
      patchAssistant({ status: "failed" });
      setError(opts.failureMessage);
      return "failed";
    } finally {
      setStreaming(false);
      abortRef.current = null;
    }
  }

  function dropTempMessages(...ids: string[]) {
    setMessages((current) => current.filter((m) => !ids.includes(m.id)));
  }

  async function handleEditSaveReal() {
    if (!editingReal || streaming) return;
    const content = editingReal.draft.trim();
    if (!content) return;
    const target = messages.find((m) => m.id === editingReal.id);
    if (!target) return;

    // Optimistic new branch (issue #19): edited user message +
    // streaming assistant bubble, shown immediately with a live
    // "Generating…" state and a working Stop button.
    const tempUserId = `tmp-${crypto.randomUUID()}`;
    const tempAssistantId = `tmp-${crypto.randomUUID()}`;
    const previousLeafId = activeLeafId;
    setActiveLeafId(tempAssistantId);
    setMessages((current) => [
      ...current,
      {
        id: tempUserId,
        parentId: target.parentId,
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
        providerSlug: target.providerSlug ?? "mock",
        modelKey: target.modelKey ?? "mock-fast",
        createdAt: Date.now(),
      },
    ]);

    const outcome = await runBranchStream({
      url: `/api/messages/${encodeURIComponent(target.id)}/edit`,
      body: JSON.stringify({ content, clientRequestId: crypto.randomUUID() }),
      tempUserId,
      tempAssistantId,
      failureMessage: "Could not save the edited message. Please try again.",
    });

    if (outcome === "failed") {
      // Nothing was (provably) persisted: drop the optimistic branch
      // and keep the edit form open with the draft intact.
      dropTempMessages(tempUserId, tempAssistantId);
      setActiveLeafId(previousLeafId);
      return;
    }
    setEditingReal(null);
    await load({ reconcileStreaming: outcome === "aborted" });
  }

  async function handleRegenerateReal(message: MockMessage) {
    if (streaming || !message.parentId) return;

    // Optimistic sibling reply under the same user message; the
    // original reply stays untouched as the previous sibling.
    const tempAssistantId = `tmp-${crypto.randomUUID()}`;
    const previousLeafId = activeLeafId;
    setActiveLeafId(tempAssistantId);
    setMessages((current) => [
      ...current,
      {
        id: tempAssistantId,
        parentId: message.parentId,
        role: "assistant",
        content: "",
        status: "streaming",
        providerSlug: message.providerSlug ?? "mock",
        modelKey: message.modelKey ?? "mock-fast",
        createdAt: Date.now(),
      },
    ]);

    const outcome = await runBranchStream({
      url: `/api/messages/${encodeURIComponent(message.id)}/regenerate`,
      body: JSON.stringify({ clientRequestId: crypto.randomUUID() }),
      // Existing user message: remapping it to itself is a no-op.
      tempUserId: message.parentId,
      tempAssistantId,
      failureMessage: "Could not regenerate the response. Please try again.",
    });

    if (outcome === "failed") {
      dropTempMessages(tempAssistantId);
      setActiveLeafId(previousLeafId);
      return;
    }
    await load({ reconcileStreaming: outcome === "aborted" });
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
      {/* Issue #61: notice and toolbar are independent — the notice
          must never hide Export/Summarize, and it is dismissible. */}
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
          </button>{" "}
          <button
            type="button"
            onClick={() => setContextNotice(null)}
            className="font-medium text-primary underline-offset-4 hover:underline"
          >
            Dismiss
          </button>
        </p>
      ) : null}
      {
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
          {summarizationEnabled ? (
            <button
              type="button"
              onClick={() => void handleSummarize()}
              disabled={streaming}
              className="rounded-md px-2 py-1 text-xs text-muted-foreground hover:bg-accent hover:text-accent-foreground disabled:opacity-50"
            >
              Summarize older context
            </button>
          ) : null}
          <button
            type="button"
            onClick={() => void handleResetContext()}
            disabled={streaming}
            className="rounded-md px-2 py-1 text-xs text-muted-foreground hover:bg-accent hover:text-accent-foreground disabled:opacity-50"
          >
            Reset context
          </button>
        </div>
      }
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
        disabled={loading}
        disabledReason={loading ? "Loading conversation…" : undefined}
        placeholder="Message Orvyneloa…"
      />
    </div>
  );
}

export function ChatWorkspace({ conversationId }: { conversationId: string }) {
  // Issue #53: key by conversation so navigating /c/A -> /c/B remounts
  // with fresh state (and runs the old instance's abort/cleanup)
  // instead of reusing state, timers, and stream closures.
  if (conversationId.startsWith("mock-")) {
    return <MockChatWorkspace key={conversationId} conversationId={conversationId} />;
  }
  return <RealChatWorkspace key={conversationId} conversationId={conversationId} />;
}
