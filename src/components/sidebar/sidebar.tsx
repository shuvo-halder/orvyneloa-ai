"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import {
  Archive,
  ArchiveRestore,
  Check,
  MoreHorizontal,
  MessageSquare,
  Pencil,
  Pin,
  PinOff,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";

import { cn } from "@/lib/utils";
import { groupConversations } from "@/lib/chat/grouping";
import {
  createMockConversation,
  deleteMockConversation,
  renameMockConversation,
  setMockConversationArchived,
  setMockConversationPinned,
  type MockConversation,
} from "@/lib/chat/mock-store";
import { useMockStore } from "@/lib/chat/use-mock-store";

interface SidebarProps {
  activeConversationId?: string | null;
  collapsed?: boolean;
  onNavigate?: () => void;
  searchInputId?: string;
}

export function Sidebar({
  activeConversationId,
  collapsed = false,
  onNavigate,
  searchInputId = "conversation-search",
}: SidebarProps) {
  const router = useRouter();
  const { state, ready, update } = useMockStore();
  const [query, setQuery] = useState("");
  const [showArchived, setShowArchived] = useState(false);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [draftTitle, setDraftTitle] = useState("");
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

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
          <label htmlFor={searchInputId} className="sr-only">
            Search conversations
          </label>
          <input
            id={searchInputId}
            data-conversation-search
            aria-keyshortcuts="Control+K Meta+K"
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
                {group.items.map((conversation: MockConversation) => {
                  const isMenuOpen = openMenuId === conversation.id;
                  const isRenaming = renamingId === conversation.id;
                  const isConfirmingDelete = confirmDeleteId === conversation.id;
                  const isArchived = conversation.archivedAt !== null;

                  function closeMenu() {
                    setOpenMenuId(null);
                    setRenamingId(null);
                    setConfirmDeleteId(null);
                  }

                  function commitRename() {
                    const title = draftTitle.trim();
                    if (title) {
                      update((current) => renameMockConversation(current, conversation.id, title));
                    }
                    closeMenu();
                  }

                  function handleDelete() {
                    update((current) => deleteMockConversation(current, conversation.id));
                    closeMenu();
                    if (conversation.id === activeConversationId) {
                      router.push("/");
                    }
                  }

                  return (
                    <li
                      key={conversation.id}
                      className="group relative"
                      onKeyDown={(event) => {
                        if (event.key === "Escape") closeMenu();
                      }}
                    >
                      {isRenaming ? (
                        <form
                          className="flex items-center gap-1 rounded-md px-2 py-1.5"
                          onSubmit={(event) => {
                            event.preventDefault();
                            commitRename();
                          }}
                        >
                          <label className="sr-only" htmlFor={`rename-${conversation.id}`}>
                            Rename conversation
                          </label>
                          <input
                            id={`rename-${conversation.id}`}
                            autoFocus
                            value={draftTitle}
                            onChange={(event) => setDraftTitle(event.target.value)}
                            onBlur={commitRename}
                            className="h-8 min-w-0 flex-1 rounded-md border border-input bg-background px-2 text-sm"
                          />
                          <button
                            type="submit"
                            aria-label="Save title"
                            className="flex size-8 shrink-0 items-center justify-center rounded-md hover:bg-accent"
                          >
                            <Check aria-hidden className="size-4" />
                          </button>
                        </form>
                      ) : (
                        <div className="flex items-center">
                          <Link
                            href={`/c/${conversation.id}`}
                            onClick={onNavigate}
                            aria-current={
                              conversation.id === activeConversationId ? "page" : undefined
                            }
                            className={cn(
                              "flex min-w-0 flex-1 items-center gap-2 rounded-md px-2 py-2 text-sm hover:bg-accent",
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
                          <button
                            type="button"
                            aria-label={`Conversation actions for ${conversation.title}`}
                            aria-haspopup="menu"
                            aria-expanded={isMenuOpen}
                            onClick={() => {
                              setOpenMenuId(isMenuOpen ? null : conversation.id);
                              setConfirmDeleteId(null);
                            }}
                            className="flex size-8 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground"
                          >
                            <MoreHorizontal aria-hidden className="size-4" />
                          </button>
                        </div>
                      )}

                      {isMenuOpen && !isRenaming ? (
                        <div
                          role="menu"
                          aria-label={`Actions for ${conversation.title}`}
                          className="absolute right-0 z-20 mt-1 flex w-48 flex-col rounded-md border border-border bg-popover p-1 text-popover-foreground shadow-md"
                        >
                          {isConfirmingDelete ? (
                            <>
                              <p className="px-2 py-1.5 text-xs text-muted-foreground">
                                Delete this conversation and its messages?
                              </p>
                              <button
                                type="button"
                                role="menuitem"
                                onClick={handleDelete}
                                className="flex items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm text-destructive hover:bg-accent"
                              >
                                <Trash2 aria-hidden className="size-4" /> Yes, delete
                              </button>
                              <button
                                type="button"
                                role="menuitem"
                                onClick={() => setConfirmDeleteId(null)}
                                className="flex items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm hover:bg-accent"
                              >
                                <X aria-hidden className="size-4" /> Cancel
                              </button>
                            </>
                          ) : (
                            <>
                              <button
                                type="button"
                                role="menuitem"
                                onClick={() => {
                                  setDraftTitle(conversation.title);
                                  setRenamingId(conversation.id);
                                }}
                                className="flex items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm hover:bg-accent"
                              >
                                <Pencil aria-hidden className="size-4" /> Rename
                              </button>
                              <button
                                type="button"
                                role="menuitem"
                                onClick={() => {
                                  update((current) =>
                                    setMockConversationPinned(
                                      current,
                                      conversation.id,
                                      !conversation.isPinned,
                                    ),
                                  );
                                  closeMenu();
                                }}
                                className="flex items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm hover:bg-accent"
                              >
                                {conversation.isPinned ? (
                                  <>
                                    <PinOff aria-hidden className="size-4" /> Unpin
                                  </>
                                ) : (
                                  <>
                                    <Pin aria-hidden className="size-4" /> Pin
                                  </>
                                )}
                              </button>
                              <button
                                type="button"
                                role="menuitem"
                                onClick={() => {
                                  update((current) =>
                                    setMockConversationArchived(
                                      current,
                                      conversation.id,
                                      !isArchived,
                                    ),
                                  );
                                  closeMenu();
                                }}
                                className="flex items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm hover:bg-accent"
                              >
                                {isArchived ? (
                                  <>
                                    <ArchiveRestore aria-hidden className="size-4" /> Unarchive
                                  </>
                                ) : (
                                  <>
                                    <Archive aria-hidden className="size-4" /> Archive
                                  </>
                                )}
                              </button>
                              <button
                                type="button"
                                role="menuitem"
                                onClick={() => setConfirmDeleteId(conversation.id)}
                                className="flex items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm text-destructive hover:bg-accent"
                              >
                                <Trash2 aria-hidden className="size-4" /> Delete
                              </button>
                            </>
                          )}
                        </div>
                      ) : null}
                    </li>
                  );
                })}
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
