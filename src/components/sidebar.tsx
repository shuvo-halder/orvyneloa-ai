import { formatDistanceToNow } from "date-fns";
import { Link } from "@tanstack/react-router";
import { Plus, Search, SlidersHorizontal, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { useChatStore } from "@/lib/chat-store";

export function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const conversations = useChatStore((state) => state.conversations);
  const activeId = useChatStore((state) => state.activeId);
  const newThread = useChatStore((state) => state.newThread);
  const select = useChatStore((state) => state.select);
  const remove = useChatStore((state) => state.remove);
  const [query, setQuery] = useState("");

  const threads = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return [...conversations]
      .filter((thread) => {
        if (!needle) return true;
        if (thread.title.toLowerCase().includes(needle)) return true;
        return thread.messages.some((message) => message.content.toLowerCase().includes(needle));
      })
      .sort((a, b) => b.updatedAt - a.updatedAt);
  }, [conversations, query]);

  return (
    <div className="flex h-full w-full flex-col">
      <div className="px-4 pt-5 pb-4">
        <p className="text-xs font-medium tracking-widest text-faint uppercase">Workspace</p>
        <h1 className="mt-1 font-serif text-3xl tracking-tight text-balance">Orvyneloa</h1>
      </div>
      <div className="px-3">
        <button
          type="button"
          className="flex h-11 w-full items-center justify-center gap-2 rounded-md border border-line-strong bg-elevated text-sm font-medium hover:bg-subtle"
          onClick={() => {
            newThread();
            onNavigate?.();
          }}
        >
          <Plus className="size-4" />
          New thread
        </button>
        <label className="mt-3 flex h-11 items-center gap-2 rounded-md border border-line bg-elevated px-3">
          <Search className="size-4 shrink-0 text-faint" />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search threads"
            className="w-full bg-transparent text-sm outline-none placeholder:text-faint"
            aria-label="Search threads"
          />
        </label>
      </div>
      <div className="mt-4 min-h-0 flex-1 overflow-y-auto px-2 pb-4">
        {threads.length === 0 ? (
          <p className="px-2 py-6 text-sm text-muted">No threads match.</p>
        ) : (
          <ul className="space-y-1">
            {threads.map((thread) => {
              const active = thread.id === activeId;
              return (
                <li key={thread.id}>
                  <div
                    className={`group flex items-stretch rounded-md ${active ? "bg-subtle" : "hover:bg-subtle"}`}
                  >
                    <button
                      type="button"
                      className="min-w-0 flex-1 px-3 py-2.5 text-left"
                      onClick={() => {
                        select(thread.id);
                        onNavigate?.();
                      }}
                    >
                      <span className="block truncate text-sm font-medium">{thread.title}</span>
                      {thread.updatedAt > 0 ? (
                        <span className="mt-0.5 block text-xs text-faint">
                          {formatDistanceToNow(thread.updatedAt, { addSuffix: true })}
                        </span>
                      ) : (
                        <span className="mt-0.5 block text-xs text-faint">Empty</span>
                      )}
                    </button>
                    <button
                      type="button"
                      className="mr-1 inline-flex size-11 shrink-0 items-center justify-center rounded-sm text-faint opacity-100 hover:text-danger md:opacity-0 md:group-hover:opacity-100 md:focus-visible:opacity-100"
                      aria-label={`Delete ${thread.title}`}
                      onClick={() => remove(thread.id)}
                    >
                      <Trash2 className="size-4" />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
      <div className="border-t border-line p-3">
        <Link
          to="/admin"
          onClick={() => onNavigate?.()}
          className="flex h-11 items-center gap-2 rounded-md px-3 text-sm font-medium hover:bg-subtle"
        >
          <SlidersHorizontal className="size-4" />
          Admin
        </Link>
      </div>
    </div>
  );
}
