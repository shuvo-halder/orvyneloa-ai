import { Check, Copy, Pencil, RefreshCw } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Markdown } from "@/components/markdown";
import { activeThread, useChatStore, type ChatMessage } from "@/lib/chat-store";
import { defaultControls, resolveModel } from "@/lib/controls";

const PROMPTS = [
  {
    index: "01",
    title: "Product paragraph",
    hint: "Say what the app is, in one calm paragraph.",
    body: "Rewrite this in one calm paragraph: a self-hosted chat app that stores conversations in your own database and calls outside models only when you allow it.",
  },
  {
    index: "02",
    title: "Fail closed",
    hint: "Unknown price means the router does not send.",
    body: "Explain a fail-closed free-only model router in plain language. Unknown price means do not send.",
  },
  {
    index: "03",
    title: "Small VPS",
    hint: "A short checklist for one box behind HTTPS.",
    body: "Give me a short deployment checklist for a single-user chat app on a small Linux VPS behind HTTPS.",
  },
  {
    index: "04",
    title: "Dropped stream",
    hint: "Keep a partial reply if the connection dies.",
    body: "How should a chat client keep a partial reply if the stream drops halfway through?",
  },
];

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      className="inline-flex h-9 items-center gap-1.5 rounded-sm px-2 text-xs text-faint hover:bg-subtle hover:text-fg"
      onClick={() => {
        void navigator.clipboard.writeText(text).then(() => {
          setCopied(true);
          window.setTimeout(() => setCopied(false), 1200);
        });
      }}
    >
      {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
      {copied ? "Copied" : "Copy"}
    </button>
  );
}

function Bubble({
  message,
  canEdit,
  canRetry,
  onEdit,
  onRetry,
}: {
  message: ChatMessage;
  canEdit: boolean;
  canRetry: boolean;
  onEdit: (message: ChatMessage) => void;
  onRetry: () => void;
}) {
  if (message.role === "user") {
    return (
      <div className="rise flex justify-end">
        <div className="max-w-lg">
          <div className="rounded-lg bg-subtle px-4 py-3 text-base leading-relaxed">
            {message.content}
          </div>
          {canEdit ? (
            <div className="mt-1 flex justify-end">
              <button
                type="button"
                className="inline-flex h-9 items-center gap-1.5 rounded-sm px-2 text-xs text-faint hover:bg-subtle hover:text-fg"
                onClick={() => onEdit(message)}
              >
                <Pencil className="size-3.5" />
                Edit
              </button>
            </div>
          ) : null}
        </div>
      </div>
    );
  }

  const pending = message.status === "streaming" && !message.content;
  return (
    <article className="rise" aria-live="polite">
      <p className="mb-1 text-xs font-medium tracking-wide text-faint uppercase">Assistant</p>
      {pending ? (
        <p className="shimmer text-base">Thinking</p>
      ) : (
        <div className={message.status === "streaming" ? "caret" : undefined}>
          <Markdown text={message.content} />
        </div>
      )}
      {message.status === "error" ? (
        <p className="mt-2 text-sm text-danger">The reply did not finish.</p>
      ) : null}
      {message.status === "done" && message.content ? (
        <div className="mt-1 flex items-center gap-1">
          <CopyButton text={message.content} />
          {canRetry ? (
            <button
              type="button"
              className="inline-flex h-9 items-center gap-1.5 rounded-sm px-2 text-xs text-faint hover:bg-subtle hover:text-fg"
              onClick={onRetry}
            >
              <RefreshCw className="size-3.5" />
              Retry
            </button>
          ) : null}
        </div>
      ) : null}
    </article>
  );
}

export function Thread({
  onPrompt,
  onEdit,
  onRetry,
}: {
  onPrompt: (text: string) => void;
  onEdit: (message: ChatMessage) => void;
  onRetry: () => void;
}) {
  const thread = useChatStore((state) => activeThread(state));
  const modelId = useChatStore((state) => state.modelId);
  const controls = useChatStore((state) => state.controls);
  const model = resolveModel(modelId, controls ?? defaultControls());
  const scroller = useRef<HTMLDivElement>(null);
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const node = scroller.current;
    if (!node) return;
    const distance = node.scrollHeight - node.scrollTop - node.clientHeight;
    if (distance < 160) end.current?.scrollIntoView({ block: "end" });
  }, [thread.messages]);

  if (thread.messages.length === 0) {
    return (
      <div className="flex min-h-0 flex-1 flex-col justify-center overflow-y-auto px-4 py-8">
        <div className="mx-auto w-full max-w-2xl">
          <p className="text-xs font-medium tracking-widest text-faint uppercase">
            {model.connected ? model.name : `${model.name} is locked`}
          </p>
          <h2 className="mt-3 max-w-xl font-serif text-4xl leading-tight tracking-tight text-balance sm:text-5xl">
            What should we <span className="italic">work through?</span>
          </h2>
          <p className="mt-4 max-w-lg text-base leading-relaxed text-muted">
            One quiet place for the models you already trust. This preview answers with Grok.
            Anything else fails closed until a key is stored on the server.
          </p>
          <div className="mt-8 grid grid-cols-1 gap-3 sm:grid-cols-2">
            {PROMPTS.map((prompt) => (
              <button
                key={prompt.index}
                type="button"
                onClick={() => onPrompt(prompt.body)}
                className="rounded-lg border border-line bg-elevated p-4 text-left hover:border-line-strong hover:bg-subtle"
              >
                <span className="font-mono text-xs text-faint">{prompt.index}</span>
                <span className="mt-2 block text-sm font-medium">{prompt.title}</span>
                <span className="mt-1 block text-sm leading-relaxed text-muted">{prompt.hint}</span>
              </button>
            ))}
          </div>
        </div>
      </div>
    );
  }

  const lastUser = [...thread.messages].reverse().find((message) => message.role === "user");
  const lastAssistant = [...thread.messages]
    .reverse()
    .find((message) => message.role === "assistant");

  return (
    <div ref={scroller} className="min-h-0 flex-1 overflow-y-auto">
      <div className="mx-auto flex w-full max-w-2xl flex-col gap-6 px-4 py-8">
        {thread.messages.map((message) => (
          <Bubble
            key={message.id}
            message={message}
            canEdit={message.id === lastUser?.id && message.status !== "streaming"}
            canRetry={
              message.id === lastAssistant?.id &&
              message.status === "done" &&
              !thread.messages.some((item) => item.status === "streaming")
            }
            onEdit={onEdit}
            onRetry={onRetry}
          />
        ))}
        <div ref={end} />
      </div>
    </div>
  );
}
