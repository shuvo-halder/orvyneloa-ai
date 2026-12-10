"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Archive, MessageSquare, Plus, Search } from "lucide-react";

import { cn } from "@/lib/utils";
import { groupConversations } from "@/lib/chat/grouping";
import { createMockConversation, type MockConversation } from "@/lib/chat/mock-store";
import { useMockStore } from "@/lib/chat/use-mock-store";

interface SidebarProps {
  activeConversationId?: string | null;
  collapsed?: boolean;
  onNavigate?: () => void;
}

export function Sidebar({ activeConversationId, collapsed = false, onNavigate }: SidebarProps) {
  const router = useRouter();
  const { state, ready, update } = useMockStore();
  const [query, setQuery] = useState("");
  const [showArchived, setShowArchived] = useState(false);

  const groups = useMemo(
    () =>
      groupConversations(state.conversations, {
        query,
        showArchived,
      }),
    [state.conversations, query, showArchived],
  );

  function handleNewChat() {
    let newId = "";
    update((current) => {
      const { state: next, conversation } = createMockConversation(current);
      newId = conversation.id;
      return next;
    });
    onNavigate?.();
    // Defer navigation until after the state updater has run.
    queueMicrotask(() => {
      if (newId) router.push(`/c/${newId}`);
    });
  }

  if (collapsed) {
    return (
      <div className="flex h-full flex-col items-center gap-2 py-3">
        <button
          type="button"
          onClick={handleNewChat}
          aria-label="New chat"
          title="New chat"
          className="flex size-10 items-center justify-center rounded-md hover:bg-accent"
        >
          <Plus aria-hidden className="size-5" />
        </button>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col">
      <div className="flex flex-col gap-3 p-3">
        <button
          type="button"
          onClick={handleNewChat}
          className="flex h-10 items-center gap-2 rounded-md bg-primary px-3 text-sm font-medium text-primary-foreground hover:bg-primary/90"
        >
          <Plus aria-hidden className="size-4" />
          New chat
        </button>

        <div className="relative">
          <Search
            aria-hidden
            className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
          />
          <label htmlFor="conversation-search" className="sr-only">
            Search conversations
          </label>
          <input
            id="conversation-search"
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search conversations"
            className="h-10 w-full rounded-md border border-input bg-background py-2 pl-9 pr-3 text-sm"
          />
        </div>

        <button
          type="button"
          onClick={() => setShowArchived((value) => !value)}
          aria-pressed={showArchived}
          className="flex items-center gap-2 self-start rounded-md px-2 py-1 text-xs text-muted-foreground hover:bg-accent hover:text-accent-foreground"
        >
          <Archive aria-hidden className="size-3.5" />
          {showArchived ? "Hide archived" : "Show archived"}
        </button>
      </div>

      <nav aria-label="Conversations" className="min-h-0 flex-1 overflow-y-auto px-3 pb-3">
        {!ready ? (
          <p className="px-2 py-1 text-sm text-muted-foreground">Loading conversations…</p>
        ) : groups.length === 0 ? (
          <p className="px-2 py-1 text-sm text-muted-foreground">
            {query ? "No matching conversations." : "No conversations yet."}
          </p>
        ) : (
          groups.map((group) => (
            <div key={group.label} className="mb-4">
              <h2 className="px-2 py-1 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                {group.label}
              </h2>
              <ul className="flex flex-col gap-0.5">
                {group.items.map((conversation: MockConversation) => (
                  <li key={conversation.id}>
                    <Link
                      href={`/c/${conversation.id}`}
                      onClick={onNavigate}
                      aria-current={conversation.id === activeConversationId ? "page" : undefined}
                      className={cn(
                        "flex items-center gap-2 rounded-md px-2 py-2 text-sm hover:bg-accent",
                        conversation.id === activeConversationId &&
                          "bg-accent font-medium text-accent-foreground",
                      )}
                    >
                      <MessageSquare
                        aria-hidden
                        className="size-4 shrink-0 text-muted-foreground"
                      />
                      <span className="truncate">{conversation.title}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))
        )}
      </nav>

      <div className="border-t border-border p-3">
        <p className="rounded-md bg-muted px-2 py-1.5 text-xs text-muted-foreground">
          Mock data — development preview. Chats are stored only in this browser.
        </p>
      </div>
    </div>
  );
}
