import { ArrowUp, Square } from "lucide-react";
import { useEffect, useRef } from "react";

export function Composer({
  value,
  onChange,
  onSend,
  onStop,
  streaming,
  error,
}: {
  value: string;
  onChange: (value: string) => void;
  onSend: () => void;
  onStop: () => void;
  streaming: boolean;
  error: string | null;
}) {
  const field = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const node = field.current;
    if (!node) return;
    node.style.height = "0px";
    node.style.height = `${Math.min(node.scrollHeight, 180)}px`;
  }, [value]);

  const canSend = value.trim().length > 0 && !streaming;

  return (
    <div className="relative px-4 pb-4">
      <div className="thread-fade pointer-events-none absolute inset-x-0 -top-8 h-8" />
      <form
        className="mx-auto flex w-full max-w-2xl items-end gap-2 rounded-xl border border-line bg-elevated p-2 focus-within:border-line-strong"
        onSubmit={(event) => {
          event.preventDefault();
          if (streaming) onStop();
          else onSend();
        }}
      >
        <label className="sr-only" htmlFor="composer">
          Message
        </label>
        <textarea
          id="composer"
          ref={field}
          rows={1}
          value={value}
          placeholder="Message Orvyneloa"
          className="max-h-44 min-h-10 w-full flex-1 resize-none bg-transparent px-2 py-2 text-base leading-relaxed outline-none placeholder:text-faint"
          onChange={(event) => onChange(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.shiftKey) {
              event.preventDefault();
              if (!streaming) onSend();
            }
          }}
        />
        <button
          type="submit"
          disabled={!streaming && !canSend}
          aria-label={streaming ? "Stop reply" : "Send message"}
          className="mb-0.5 inline-flex size-10 shrink-0 items-center justify-center rounded-pill bg-accent text-accent-fg disabled:opacity-40"
        >
          {streaming ? <Square className="size-3.5 fill-current" /> : <ArrowUp className="size-4" />}
        </button>
      </form>
      {error ? (
        <p className="mx-auto mt-2 w-full max-w-2xl px-2 text-xs text-danger">{error}</p>
      ) : null}
    </div>
  );
}
