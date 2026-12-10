"use client";

import Link from "next/link";

import { useMockStore } from "@/lib/chat/use-mock-store";

export function ChatWorkspace({ conversationId }: { conversationId: string }) {
  const { state, ready } = useMockStore();
  const conversation = state.conversations.find((c) => c.id === conversationId);

  if (!ready) {
    return (
      <div className="mx-auto w-full max-w-3xl px-4 py-8" aria-busy="true">
        <p className="text-sm text-muted-foreground">Loading conversation…</p>
      </div>
    );
  }

  if (!conversation) {
    return (
      <div className="mx-auto flex w-full max-w-3xl flex-col items-start gap-3 px-4 py-8">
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
    <div className="mx-auto flex h-full w-full max-w-3xl flex-col px-4 py-6">
      <p className="mb-4 rounded-md bg-muted px-3 py-2 text-xs text-muted-foreground" role="note">
        Mock data — development preview. Messages stay in this browser (localStorage) until the
        server gateway path is enabled.
      </p>
      <div className="min-h-0 flex-1 overflow-y-auto">
        {conversation.messages.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted-foreground">
            No messages yet. Start the conversation below.
          </p>
        ) : (
          <ol className="flex flex-col gap-4">
            {conversation.messages.map((message) => (
              <li key={message.id} className={message.role === "user" ? "self-end" : "self-start"}>
                <article
                  className={
                    message.role === "user"
                      ? "max-w-xl rounded-2xl bg-primary px-4 py-3 text-primary-foreground"
                      : "max-w-xl rounded-2xl bg-muted px-4 py-3 text-foreground"
                  }
                >
                  <p className="whitespace-pre-wrap text-sm leading-relaxed">{message.content}</p>
                  <p className="mt-2 text-xs opacity-70">
                    {message.role === "assistant"
                      ? `${message.providerSlug ?? "mock"} · ${message.modelKey ?? "mock"}`
                      : "You"}
                  </p>
                </article>
              </li>
            ))}
          </ol>
        )}
      </div>
    </div>
  );
}
