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
        className="mx-auto w-full max-w-2xl rounded-xl border border-line bg-elevated p-2"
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
          className="max-h-44 w-full resize-none bg-transparent px-3 py-2 text-base leading-relaxed outline-none placeholder:text-faint"
          onChange={(event) => onChange(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.shiftKey) {
              event.preventDefault();
              if (!streaming) onSend();
            }
          }}
        />
        <div className="flex items-center justify-between gap-3 px-2 pt-1 pb-1">
          <p className={`min-w-0 truncate text-xs ${error ? "text-danger" : "text-faint"}`}>
            {error ?? "Enter to send. Shift+Enter for a new line."}
          </p>
          <button
            type="submit"
            disabled={!streaming && !canSend}
            aria-label={streaming ? "Stop reply" : "Send message"}
            className="inline-flex size-10 shrink-0 items-center justify-center rounded-pill bg-accent text-accent-fg disabled:opacity-40"
          >
            {streaming ? <Square className="size-3.5 fill-current" /> : <ArrowUp className="size-4" />}
          </button>
        </div>
      </form>
    </div>
  );
}
