"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowDown, Check, ChevronLeft, ChevronRight, Copy, Pencil, RefreshCw } from "lucide-react";

import type { SiblingPosition } from "@/lib/chat/branching";
import { canManualRetry } from "@/lib/ai/streaming/retry-policy";
import type { MockMessage } from "@/lib/chat/mock-store";
import { cn } from "@/lib/utils";

interface MessageListProps {
  messages: readonly MockMessage[];
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  /** Assistant message renderer (Markdown in MN-P03-005). */
  renderAssistantContent?: (message: MockMessage) => ReactNode;
  /** Branch sibling info for assistant messages (MN-P05-004). */
  branchControlsFor?: (message: MockMessage) => SiblingPosition | null;
  onSwitchBranch?: (leafMessageId: string) => void;
  /** Edit a user message / regenerate an assistant reply (MN-P05-005). */
  onEditUser?: (message: MockMessage) => void;
  onRegenerate?: (message: MockMessage) => void;
  /**
   * True while a reply is streaming (issue #18): branch switching,
   * Edit, and Regenerate controls are disabled so the user cannot
   * hide the streaming reply mid-flight or silently no-op an edit.
   */
  streaming?: boolean;
}

const NEAR_BOTTOM_PX = 120;

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);

  async function onCopy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard unavailable; leave the button unchanged.
    }
  }

  return (
    <button
      type="button"
      onClick={onCopy}
      aria-label={copied ? "Copied" : "Copy response"}
      className="flex items-center gap-1 rounded-md px-2 py-1 text-xs text-muted-foreground hover:bg-accent hover:text-accent-foreground"
    >
      {copied ? (
        <Check aria-hidden className="size-3.5" />
      ) : (
        <Copy aria-hidden className="size-3.5" />
      )}
      {copied ? "Copied" : "Copy"}
    </button>
  );
}

export function MessageList({
  messages,
  loading = false,
  error = null,
  onRetry,
  renderAssistantContent,
  branchControlsFor,
  onSwitchBranch,
  onEditUser,
  onRegenerate,
  streaming = false,
}: MessageListProps) {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const [showScrollButton, setShowScrollButton] = useState(false);
  const [announcement, setAnnouncement] = useState("");
  const prevStreamingRef = useRef(false);

  // Issue #38: announce streaming completion ONCE via a dedicated
  // status region instead of wrapping the whole transcript in
  // aria-live (which flooded screen readers per streamed token).
  useEffect(() => {
    const wasStreaming = prevStreamingRef.current;
    // Issue #77: update before any early return, or every later
    // list change re-announces completion.
    prevStreamingRef.current = streaming;
    if (wasStreaming && !streaming) {
      const last = messages.at(-1);
      const label =
        last?.status === "completed"
          ? "Response complete."
          : last?.status === "failed"
            ? "Response failed."
            : "Response finished.";
      setAnnouncement("");
      const t = window.setTimeout(() => setAnnouncement(label), 50);
      return () => window.clearTimeout(t);
    }
    return undefined;
  }, [messages, streaming]);

  function isNearBottom(): boolean {
    const el = scrollRef.current;
    if (!el) return true;
    return el.scrollHeight - el.scrollTop - el.clientHeight <= NEAR_BOTTOM_PX;
  }

  function scrollToBottom() {
    const el = scrollRef.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }

  const hasScrolledToBottomOnceRef = useRef(false);

  useEffect(() => {
    // Issue #81: first non-empty render lands on the latest
    // message (initial scrollTop=0 fails the near-bottom check).
    if (!hasScrolledToBottomOnceRef.current && messages.length > 0) {
      hasScrolledToBottomOnceRef.current = true;
      const el = scrollRef.current;
      if (el) el.scrollTo({ top: el.scrollHeight });
      return;
    }
    if (isNearBottom()) {
      scrollToBottom();
    }
  }, [messages]);

  function handleScroll() {
    setShowScrollButton(!isNearBottom());
  }

  if (loading) {
    return (
      <div className="mx-auto w-full max-w-3xl px-4 py-8" aria-busy="true">
        <p className="sr-only">Loading conversation…</p>
        <div className="flex flex-col gap-4" aria-hidden>
          <div className="h-16 w-2/3 animate-pulse rounded-2xl bg-muted" />
          <div className="h-16 w-1/2 animate-pulse self-end rounded-2xl bg-muted" />
          <div className="h-16 w-3/5 animate-pulse rounded-2xl bg-muted" />
        </div>
      </div>
    );
  }

  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      {/* Issue #38: completion-only announcements (transcript itself
          is intentionally NOT a live region). */}
      <p role="status" className="sr-only" aria-live="polite" aria-atomic="true">
        {announcement}
      </p>
      <div
        ref={scrollRef}
        onScroll={handleScroll}
        className="min-h-0 flex-1 overflow-y-auto px-4 py-4"
      >
        <div className="mx-auto flex w-full max-w-3xl flex-col gap-3">
          {error ? (
            <div
              role="alert"
              className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm"
            >
              <p>{error}</p>
              {onRetry ? (
                <button
                  type="button"
                  onClick={onRetry}
                  className="mt-1 font-medium text-primary underline-offset-4 hover:underline"
                >
                  Retry
                </button>
              ) : null}
            </div>
          ) : null}

          {messages.length === 0 && !error ? (
            <p className="py-6 text-center text-sm text-muted-foreground">
              No messages yet. Send the first message below.
            </p>
          ) : (
            messages.map((message) => (
              <div
                key={message.id}
                className={cn(
                  "flex w-full",
                  message.role === "user" ? "justify-end" : "justify-start",
                )}
              >
                <article
                  className={cn(
                    "max-w-[85%] rounded-2xl px-4 py-2.5 sm:max-w-xl",
                    message.role === "user"
                      ? "bg-primary text-primary-foreground"
                      : "bg-muted text-foreground",
                  )}
                >
                  {message.role === "assistant" && renderAssistantContent ? (
                    renderAssistantContent(message)
                  ) : (
                    <p className="whitespace-pre-wrap text-sm leading-relaxed">{message.content}</p>
                  )}

                  {message.status === "streaming" ? (
                    <p className="mt-2 flex items-center gap-2 text-xs text-muted-foreground">
                      <span aria-hidden className="size-2 animate-pulse rounded-full bg-primary" />
                      Generating…
                    </p>
                  ) : null}
                  {message.status === "cancelled" ? (
                    <p className="mt-2 text-xs text-muted-foreground">
                      Stopped — partial response kept.
                    </p>
                  ) : null}
                  {message.status === "interrupted" ? (
                    <p className="mt-2 text-xs text-muted-foreground">
                      Response interrupted — partial response kept.
                    </p>
                  ) : null}
                  {message.status === "failed" ? (
                    <p className="mt-2 text-xs text-destructive">This response failed.</p>
                  ) : null}

                  <footer className="mt-2 flex items-center justify-between gap-2">
                    <span className="text-xs opacity-70">
                      {message.role === "assistant"
                        ? `${message.providerSlug ?? "mock"} · ${message.modelKey ?? "mock"}`
                        : "You"}
                    </span>
                    <span className="flex items-center gap-1">
                      {message.role === "assistant" &&
                        (() => {
                          const controls = branchControlsFor?.(message) ?? null;
                          if (!controls || controls.total <= 1 || !onSwitchBranch) return null;
                          return (
                            <span
                              className="flex items-center gap-0.5"
                              aria-label={`Response ${controls.index + 1} of ${controls.total}`}
                            >
                              <button
                                type="button"
                                disabled={streaming || !controls.previousId}
                                onClick={() =>
                                  controls.previousId && onSwitchBranch(controls.previousId)
                                }
                                aria-label="Previous response branch"
                                className="flex size-7 items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-accent-foreground disabled:opacity-40"
                              >
                                <ChevronLeft aria-hidden className="size-4" />
                              </button>
                              <span className="text-xs text-muted-foreground">
                                {controls.index + 1}/{controls.total}
                              </span>
                              <button
                                type="button"
                                disabled={streaming || !controls.nextId}
                                onClick={() => controls.nextId && onSwitchBranch(controls.nextId)}
                                aria-label="Next response branch"
                                className="flex size-7 items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-accent-foreground disabled:opacity-40"
                              >
                                <ChevronRight aria-hidden className="size-4" />
                              </button>
                            </span>
                          );
                        })()}
                      {message.role === "user" && onEditUser ? (
                        <button
                          type="button"
                          disabled={streaming}
                          onClick={() => onEditUser(message)}
                          aria-label="Edit message"
                          className="flex items-center gap-1 rounded-md px-2 py-1 text-xs text-muted-foreground hover:bg-accent hover:text-accent-foreground disabled:opacity-40"
                        >
                          <Pencil aria-hidden className="size-3.5" /> Edit
                        </button>
                      ) : null}
                      {message.role === "assistant" && onRegenerate ? (
                        <button
                          type="button"
                          disabled={streaming}
                          onClick={() => onRegenerate(message)}
                          aria-label={
                            canManualRetry(message.status)
                              ? "Retry response"
                              : "Regenerate response"
                          }
                          className="flex items-center gap-1 rounded-md px-2 py-1 text-xs text-muted-foreground hover:bg-accent hover:text-accent-foreground disabled:opacity-40"
                        >
                          <RefreshCw aria-hidden className="size-3.5" />
                          {canManualRetry(message.status) ? "Retry" : "Regenerate"}
                        </button>
                      ) : null}
                      {message.role === "assistant" && message.content ? (
                        <CopyButton text={message.content} />
                      ) : null}
                    </span>
                  </footer>
                </article>
              </div>
            ))
          )}
        </div>
      </div>

      {showScrollButton ? (
        <button
          type="button"
          onClick={scrollToBottom}
          aria-label="Scroll to bottom"
          className="absolute bottom-3 right-3 flex size-10 items-center justify-center rounded-full border border-border bg-popover text-popover-foreground shadow-md hover:bg-accent"
        >
          <ArrowDown aria-hidden className="size-4" />
        </button>
      ) : null}
    </div>
  );
}
