"use client";

import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { Send, Square } from "lucide-react";

import { Button } from "@/components/ui/button";

/**
 * Enter sends; Shift+Enter inserts a newline. IME composition
 * confirmations never send (issue #38): `isComposing` or the legacy
 * keyCode 229 guard covers CJK IME Enter-to-confirm.
 */
export function shouldSendMessageOnKeyDown(event: {
  key: string;
  shiftKey: boolean;
  isComposing?: boolean;
  keyCode?: number;
}): boolean {
  if (event.isComposing || event.keyCode === 229) return false;
  return event.key === "Enter" && !event.shiftKey;
}

interface ComposerProps {
  onSend: (content: string) => void;
  streaming?: boolean;
  onStop?: () => void;
  disabled?: boolean;
  disabledReason?: string;
  placeholder?: string;
}

const MAX_TEXTAREA_HEIGHT = 200;

export function Composer({
  onSend,
  streaming = false,
  onStop,
  disabled = false,
  disabledReason,
  placeholder = "Message Orvyneloa…",
}: ComposerProps) {
  const [value, setValue] = useState("");
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    const textarea = textareaRef.current;
    if (!textarea) return;
    textarea.style.height = "auto";
    textarea.style.height = `${Math.min(textarea.scrollHeight, MAX_TEXTAREA_HEIGHT)}px`;
  }, [value]);

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (
      shouldSendMessageOnKeyDown({
        key: event.key,
        shiftKey: event.shiftKey,
        isComposing: event.nativeEvent.isComposing,
        keyCode: event.nativeEvent.keyCode,
      })
    ) {
      event.preventDefault();
      submit();
    }
  }

  function submit() {
    const content = value.trim();
    if (!content || disabled || streaming) return;
    onSend(content);
    setValue("");
  }

  const cannotSend = disabled || streaming || value.trim().length === 0;

  return (
    <div className="border-t border-border bg-background px-3 pb-3 pt-2 sm:px-4">
      <div className="mx-auto flex w-full max-w-3xl items-end gap-2">
        <label htmlFor="chat-composer" className="sr-only">
          Message
        </label>
        <textarea
          id="chat-composer"
          ref={textareaRef}
          value={value}
          onChange={(event) => setValue(event.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          rows={1}
          disabled={disabled}
          aria-disabled={disabled}
          className="min-h-11 flex-1 resize-none rounded-xl border border-input bg-background px-3 py-2.5 text-sm leading-relaxed placeholder:text-muted-foreground disabled:opacity-60"
        />
        {streaming && onStop ? (
          <Button
            type="button"
            variant="destructive"
            onClick={onStop}
            aria-label="Stop generating"
            className="size-11 shrink-0 rounded-xl px-0"
          >
            <Square aria-hidden className="size-4 fill-current" />
          </Button>
        ) : (
          <Button
            type="button"
            onClick={submit}
            disabled={cannotSend}
            aria-label="Send message"
            className="size-11 shrink-0 rounded-xl px-0"
          >
            <Send aria-hidden className="size-4" />
          </Button>
        )}
      </div>
      <p className="mx-auto mt-1.5 w-full max-w-3xl text-xs text-muted-foreground">
        {disabled && disabledReason ? disabledReason : "Enter to send · Shift+Enter for a new line"}
      </p>
    </div>
  );
}
