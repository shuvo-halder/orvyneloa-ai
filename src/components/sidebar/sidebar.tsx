"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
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

/**
 * Conversation sidebar (issue #16 fix).
 *
 * API-first: loads real conversations from /api/conversations and
 * performs rename/pin/archive/delete through the API. The Phase 03
 * localStorage mock store remains only as a dev-preview fallback
 * when the API is unavailable, and is labeled as such in the footer.
 */

interface ApiConversation {
  id: string;
  title: string;
  selectedModelId: string | null;
  systemPrompt: string | null;
  isPinned: boolean;
  archivedAt: string | null;
  lastMessageAt: string | null;
  createdAt: string;
  updatedAt: string;
}

/** Issue #63: broadcast so every mounted Sidebar prepends the new chat. */
export const CONVERSATION_CREATED_EVENT = "orvyneloa:conversation-created";

export function prependConversation(
  current: MockConversation[],
  created: MockConversation,
): MockConversation[] {
  return [created, ...current.filter((c) => c.id !== created.id)];
}

function apiToSidebarConversation(item: ApiConversation): MockConversation {
  return {
    id: item.id,
    title: item.title,
    selectedModelId: item.selectedModelId,
    systemPrompt: item.systemPrompt,
    activeLeafId: null,
    isPinned: item.isPinned,
    archivedAt: item.archivedAt ? Date.parse(item.archivedAt) : null,
    createdAt: Date.parse(item.createdAt),
    updatedAt: Date.parse(item.updatedAt),
    lastMessageAt: item.lastMessageAt ? Date.parse(item.lastMessageAt) : null,
    messages: [],
  };
}

interface SidebarProps {
  activeConversationId?: string | null;
  collapsed?: boolean;
  onNavigate?: () => void;
  searchInputId?: string;
}

type SidebarMode = "loading" | "api" | "mock";

export function Sidebar({
  activeConversationId,
  collapsed = false,
  onNavigate,
  searchInputId = "conversation-search",
}: SidebarProps) {
  const router = useRouter();
  const { state, ready, update } = useMockStore();
  const [mode, setMode] = useState<SidebarMode>("loading");
  const [apiConversations, setApiConversations] = useState<MockConversation[]>([]);
  const [apiError, setApiError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [showArchived, setShowArchived] = useState(false);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [draftTitle, setDraftTitle] = useState("");
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const loadSeqRef = useRef(0);
  // Issue #38: menu placement (flip up near the scroll bottom) and
  // outside-click dismissal.
  const [menuOpensUp, setMenuOpensUp] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const menuButtonRefs = useRef(new Map<string, HTMLButtonElement>());

  function closeMenu() {
    setOpenMenuId(null);
    setRenamingId(null);
    setConfirmDeleteId(null);
  }

  useEffect(() => {
    if (!openMenuId) return;
    function onPointerDown(event: MouseEvent) {
      const el = menuRef.current;
      const target = event.target as Node;
      // Issue #76: trigger buttons count as inside — otherwise
      // pointerdown closes and the following click reopens.
      const onTrigger = [...menuButtonRefs.current.values()].some((btn) => btn.contains(target));
      if (el && !el.contains(target) && !onTrigger) closeMenu();
    }
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [openMenuId]);

  const loadApi = useCallback(async (search: string, archived: boolean) => {
    const seq = ++loadSeqRef.current;
    const params = new URLSearchParams({ limit: "50", archived: "false" });
    if (search.trim()) params.set("q", search.trim());

    const activeRes = await fetch(`/api/conversations?${params.toString()}`);
    if (!activeRes.ok) throw new Error("list failed");
    const activeData = (await activeRes.json()) as { items: ApiConversation[] };

    let archivedItems: ApiConversation[] = [];
    if (archived) {
      const archivedParams = new URLSearchParams({ limit: "50", archived: "true" });
      if (search.trim()) archivedParams.set("q", search.trim());
      const archivedRes = await fetch(`/api/conversations?${archivedParams.toString()}`);
      if (archivedRes.ok) {
        const archivedData = (await archivedRes.json()) as { items: ApiConversation[] };
        archivedItems = archivedData.items;
      }
    }

    if (seq !== loadSeqRef.current) return; // stale response lost the race
    setApiConversations([...activeData.items, ...archivedItems].map(apiToSidebarConversation));
    setMode("api");
    setApiError(null);
  }, []);

  useEffect(() => {
    let cancelled = false;
    loadApi("", false)
      .catch(() => {
        if (!cancelled) setMode("mock");
      })
      .finally(() => {
        if (!cancelled) {
          setMode((current) => (current === "loading" ? "mock" : current));
        }
      });
    return () => {
      cancelled = true;
    };
  }, [loadApi]);

  // Debounced server search in API mode.
  useEffect(() => {
    if (mode !== "api") return;
    const timer = window.setTimeout(() => {
      void loadApi(query, showArchived).catch(() =>
        setApiError("Could not refresh conversations."),
      );
    }, 250);
    return () => window.clearTimeout(timer);
  }, [query, showArchived, mode, loadApi]);

  // Issue #63: Ctrl+Shift+O (workspace-shell) creates via API too —
  // prepend its conversation here so it appears immediately.
  useEffect(() => {
    function onCreated(event: Event) {
      const created = (event as CustomEvent<ApiConversation>).detail;
      if (!created?.id) return;
      setApiConversations((current) =>
        prependConversation(current, apiToSidebarConversation(created)),
      );
    }
    window.addEventListener(CONVERSATION_CREATED_EVENT, onCreated);
    return () => window.removeEventListener(CONVERSATION_CREATED_EVENT, onCreated);
  }, []);

  const sourceConversations = mode === "api" ? apiConversations : state.conversations;

  const groups = useMemo(
    () =>
      groupConversations(sourceConversations, {
        // API mode already filtered server-side (title + full-text).
        query: mode === "api" ? "" : query,
        showArchived,
      }),
    [sourceConversations, query, showArchived, mode],
  );

  const isLoading = mode === "loading" || (mode === "mock" && !ready);

  async function patchApiConversation(id: string, patch: Record<string, unknown>) {
    const response = await fetch(`/api/conversations/${encodeURIComponent(id)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    if (!response.ok) throw new Error("patch failed");
    return (await response.json()) as ApiConversation;
  }

  function handleNewChat() {
    // While the API/mock mode probe is in flight, creating would
    // silently fall into the localStorage mock path even when a real
    // database backs the workspace (found by live E2E, issue #33).
    if (mode === "loading") return;
    onNavigate?.();
    if (mode === "api") {
      void (async () => {
        try {
          const response = await fetch("/api/conversations", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({}),
          });
          if (!response.ok) throw new Error("create failed");
          const created = (await response.json()) as ApiConversation;
          // Issue #63: show it in the list immediately (also notifies
          // the other mounted Sidebar instance).
          window.dispatchEvent(new CustomEvent(CONVERSATION_CREATED_EVENT, { detail: created }));
          router.push(`/c/${created.id}`);
        } catch {
          setApiError("Could not create a new conversation.");
        }
      })();
      return;
    }

    let newId = "";
    update((current) => {
      const { state: next, conversation } = createMockConversation(current);
      newId = conversation.id;
      return next;
    });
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
          disabled={mode === "loading"}
          aria-label="New chat"
          aria-keyshortcuts="Control+Shift+O"
          title="New chat (Ctrl+Shift+O)"
          className="flex size-10 items-center justify-center rounded-md hover:bg-accent"
        >
          <Plus aria-hidden className="size-5" />
        </button>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col">
      <div className="flex flex-col gap-2 px-3 pb-2 pt-3">
        <button
          type="button"
          onClick={handleNewChat}
          disabled={mode === "loading"}
          className="flex h-10 items-center gap-2 rounded-md bg-primary px-3 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:cursor-wait disabled:opacity-60"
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

        {apiError ? (
          <p role="alert" className="text-xs text-destructive">
            {apiError}
          </p>
        ) : null}
      </div>

      <nav aria-label="Conversations" className="min-h-0 flex-1 overflow-y-auto px-3 pb-3">
        {isLoading ? (
          <p className="px-2 py-1 text-sm text-muted-foreground">Loading conversations…</p>
        ) : groups.length === 0 ? (
          <p className="px-2 py-1 text-sm text-muted-foreground">
            {query ? "No matching conversations." : "No conversations yet."}
          </p>
        ) : (
          groups.map((group) => (
            <div key={group.label} className="mb-3">
              <h2 className="px-2 py-1 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                {group.label}
              </h2>
              <ul className="flex flex-col gap-0.5">
                {group.items.map((conversation) => {
                  const isMenuOpen = openMenuId === conversation.id;
                  const isRenaming = renamingId === conversation.id;
                  const isConfirmingDelete = confirmDeleteId === conversation.id;
                  const isArchived = conversation.archivedAt !== null;

                  function closeMenu() {
                    // Focus returns to the trigger; menu state resets.
                    menuButtonRefs.current.get(conversation.id)?.focus();
                    setOpenMenuId(null);
                    setRenamingId(null);
                    setConfirmDeleteId(null);
                  }

                  async function commitRename() {
                    const title = draftTitle.trim();
                    closeMenu();
                    if (!title) return;
                    if (mode === "api") {
                      setApiConversations((current) =>
                        current.map((c) => (c.id === conversation.id ? { ...c, title } : c)),
                      );
                      try {
                        await patchApiConversation(conversation.id, { title });
                      } catch {
                        setApiError("Could not rename the conversation.");
                        void loadApi(query, showArchived).catch(() => undefined);
                      }
                    } else {
                      update((current) => renameMockConversation(current, conversation.id, title));
                    }
                  }

                  async function handleDelete() {
                    closeMenu();
                    if (mode === "api") {
                      setApiConversations((current) =>
                        current.filter((c) => c.id !== conversation.id),
                      );
                      try {
                        const response = await fetch(
                          `/api/conversations/${encodeURIComponent(conversation.id)}`,
                          { method: "DELETE" },
                        );
                        if (!response.ok) throw new Error("delete failed");
                      } catch {
                        setApiError("Could not delete the conversation.");
                        void loadApi(query, showArchived).catch(() => undefined);
                        return;
                      }
                    } else {
                      update((current) => deleteMockConversation(current, conversation.id));
                    }
                    if (conversation.id === activeConversationId) {
                      router.push("/");
                    }
                  }

                  async function patchConversation(patch: Record<string, unknown>) {
                    closeMenu();
                    if (mode === "api") {
                      try {
                        const updated = await patchApiConversation(conversation.id, patch);
                        setApiConversations((current) =>
                          current.map((c) =>
                            c.id === conversation.id ? apiToSidebarConversation(updated) : c,
                          ),
                        );
                      } catch {
                        setApiError("Could not update the conversation.");
                      }
                    } else if (patch.isPinned !== undefined) {
                      update((current) =>
                        setMockConversationPinned(
                          current,
                          conversation.id,
                          Boolean(patch.isPinned),
                        ),
                      );
                    } else if (patch.archived !== undefined) {
                      update((current) =>
                        setMockConversationArchived(
                          current,
                          conversation.id,
                          Boolean(patch.archived),
                        ),
                      );
                    }
                  }

                  return (
                    <li
                      key={conversation.id}
                      className="group relative"
                      onKeyDown={(event) => {
                        if (event.key === "Escape") {
                          event.preventDefault();
                          event.stopPropagation();
                          closeMenu();
                        }
                      }}
                    >
                      {isRenaming ? (
                        <form
                          className="flex items-center gap-1 rounded-md px-2 py-1.5"
                          onSubmit={(event) => {
                            event.preventDefault();
                            void commitRename();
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
                            onBlur={() => void commitRename()}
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
                            ref={(el) => {
                              if (el) menuButtonRefs.current.set(conversation.id, el);
                              else menuButtonRefs.current.delete(conversation.id);
                            }}
                            type="button"
                            aria-label={`Conversation actions for ${conversation.title}`}
                            aria-haspopup="menu"
                            aria-expanded={isMenuOpen}
                            onClick={(event) => {
                              const opening = !isMenuOpen;
                              if (opening) {
                                const rect = (
                                  event.currentTarget as HTMLButtonElement
                                ).getBoundingClientRect();
                                setMenuOpensUp(window.innerHeight - rect.bottom < 220);
                              }
                              setOpenMenuId(opening ? conversation.id : null);
                              setConfirmDeleteId(null);
                            }}
                            onKeyDown={(event) => {
                              if (event.key === "ArrowDown" && !isMenuOpen) {
                                event.preventDefault();
                                const rect = (
                                  event.currentTarget as HTMLButtonElement
                                ).getBoundingClientRect();
                                setMenuOpensUp(window.innerHeight - rect.bottom < 220);
                                setOpenMenuId(conversation.id);
                                window.setTimeout(() => {
                                  menuRef.current
                                    ?.querySelector<HTMLElement>('[role="menuitem"]')
                                    ?.focus();
                                }, 0);
                              }
                            }}
                            className="flex size-8 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground"
                          >
                            <MoreHorizontal aria-hidden className="size-4" />
                          </button>
                        </div>
                      )}

                      {isMenuOpen && !isRenaming ? (
                        <div
                          ref={menuRef}
                          role="menu"
                          aria-label={`Actions for ${conversation.title}`}
                          onKeyDown={(event) => {
                            if (event.key !== "ArrowDown" && event.key !== "ArrowUp") {
                              if (event.key === "Tab") closeMenu();
                              return;
                            }
                            const items = Array.from(
                              event.currentTarget.querySelectorAll<HTMLElement>(
                                '[role="menuitem"]:not([disabled])',
                              ),
                            );
                            if (items.length === 0) return;
                            const index = items.indexOf(document.activeElement as HTMLElement);
                            event.preventDefault();
                            const nextIndex =
                              event.key === "ArrowDown"
                                ? index < 0
                                  ? 0
                                  : (index + 1) % items.length
                                : index <= 0
                                  ? items.length - 1
                                  : index - 1;
                            items[nextIndex]?.focus();
                          }}
                          className={`absolute right-0 z-20 flex w-48 flex-col rounded-md border border-border bg-popover p-1 text-popover-foreground shadow-md ${
                            menuOpensUp ? "bottom-full mb-1" : "mt-1"
                          }`}
                        >
                          {isConfirmingDelete ? (
                            <>
                              <p className="px-2 py-1.5 text-xs text-muted-foreground">
                                Delete this conversation and its messages?
                              </p>
                              <button
                                type="button"
                                role="menuitem"
                                onClick={() => void handleDelete()}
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
                                onClick={() =>
                                  void patchConversation({ isPinned: !conversation.isPinned })
                                }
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
                                onClick={() => void patchConversation({ archived: !isArchived })}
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

      <div className="border-t border-border px-3 py-2">
        {mode === "api" ? (
          <p className="rounded-md bg-muted px-2 py-1.5 text-xs text-muted-foreground">
            Synced with your account database.
          </p>
        ) : (
          <p className="rounded-md bg-muted px-2 py-1.5 text-xs text-muted-foreground">
            Mock data — development preview. Chats are stored only in this browser.
          </p>
        )}
      </div>
    </div>
  );
}
