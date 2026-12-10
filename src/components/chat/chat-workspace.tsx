"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";

import { Composer } from "@/components/chat/composer";
import { MarkdownMessage } from "@/components/chat/markdown-message";
import { MessageList } from "@/components/chat/message-list";
import { appendMockMessage, updateMockMessage, type MockMessage } from "@/lib/chat/mock-store";
import { chunkText, mockReplyFor } from "@/lib/chat/mock-stream";
import { useMockStore } from "@/lib/chat/use-mock-store";

export function ChatWorkspace({ conversationId }: { conversationId: string }) {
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

  function handleSend(content: string) {
    if (!conversation || streamingId) return;

    const parentMessage = conversation.messages[conversation.messages.length - 1] ?? null;

    let userMessageId = "";
    let assistantMessageId = "";
    update((current) => {
      const withUser = appendMockMessage(current, conversationId, {
        parentId: parentMessage?.id ?? null,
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

    chunksRef.current = chunkText(mockReplyFor(content), 6);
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

  function handleStop() {
    stopTimer("cancelled");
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
      <p
        role="note"
        className="mx-auto mt-3 w-[min(100%-2rem,48rem)] rounded-md bg-muted px-3 py-2 text-xs text-muted-foreground"
      >
        Mock data — development preview. Messages stay in this browser (localStorage); the server
        gateway replaces this path in Phase 04.
      </p>
      <MessageList
        messages={conversation.messages}
        renderAssistantContent={(message) => <MarkdownMessage content={message.content} />}
      />
      <Composer
        onSend={handleSend}
        streaming={streamingId !== null}
        onStop={handleStop}
        placeholder="Message ModelNest (mock)…"
      />
    </div>
  );
}
