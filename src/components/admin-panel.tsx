import { Link, useNavigate } from "@tanstack/react-router";
import { formatDistanceToNow } from "date-fns";
import { Download, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { useChatStore } from "@/lib/chat-store";
import { DEFAULT_SYSTEM, defaultControls, resolveModel } from "@/lib/controls";
import { MODELS, type ModelId } from "@/lib/models";

const TEMPERATURES = [
  { value: 0, label: "Precise" },
  { value: 0.4, label: "Balanced" },
  { value: 0.8, label: "Open" },
] as const;

const LENGTHS = [
  { value: 200, label: "Brief" },
  { value: 450, label: "Standard" },
  { value: 700, label: "Long" },
] as const;

function saveJson(filename: string, data: unknown) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

function SwitchRow({
  on,
  title,
  detail,
  onToggle,
}: {
  on: boolean;
  title: string;
  detail: string;
  onToggle: (next: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      onClick={() => onToggle(!on)}
      className="flex min-h-11 w-full items-center gap-4 rounded-md border border-line px-3 py-3 text-left hover:bg-subtle"
    >
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-medium">{title}</span>
        <span className="mt-0.5 block text-xs leading-relaxed text-muted">{detail}</span>
      </span>
      <span
        className={`relative h-7 w-12 shrink-0 rounded-pill ${on ? "bg-accent" : "border border-line-strong bg-bg"}`}
        aria-hidden="true"
      >
        <span
          className={`absolute top-1 size-5 rounded-pill transition-transform duration-150 ${
            on ? "left-1 translate-x-5 bg-accent-fg" : "left-1 bg-fg"
          }`}
        />
      </span>
    </button>
  );
}

export function AdminPanel() {
  const navigate = useNavigate();
  const conversations = useChatStore((state) => state.conversations);
  const controlsState = useChatStore((state) => state.controls);
  const controls = controlsState ?? defaultControls();
  const modelId = useChatStore((state) => state.modelId);
  const model = resolveModel(modelId, controls);
  const patchControls = useChatStore((state) => state.patchControls);
  const setShown = useChatStore((state) => state.setShown);
  const resetControls = useChatStore((state) => state.resetControls);
  const select = useChatStore((state) => state.select);
  const remove = useChatStore((state) => state.remove);
  const clearAll = useChatStore((state) => state.clearAll);
  const [resetArmed, setResetArmed] = useState(false);
  const [clearArmed, setClearArmed] = useState(false);

  useEffect(() => {
    void useChatStore.persist.rehydrate();
  }, []);

  const messages = conversations.reduce((count, thread) => count + thread.messages.length, 0);
  const threads = [...conversations].sort((a, b) => b.updatedAt - a.updatedAt);

  return (
    <div className="min-h-dvh bg-bg text-fg">
      <header className="sticky top-0 z-10 flex h-14 items-center gap-3 border-b border-line bg-bg px-4">
        <Link to="/" className="text-sm font-medium text-muted hover:text-fg">
          Workspace
        </Link>
        <h1 className="font-serif text-2xl tracking-tight">Admin</h1>
      </header>
      <main className="mx-auto grid w-full max-w-6xl items-start gap-4 px-4 py-6 lg:grid-cols-2">
        <section className="grid grid-cols-3 gap-3">
          <Stat label="Threads" value={String(conversations.length)} />
          <Stat label="Messages" value={String(messages)} />
          <Stat label="Route" value={controls.paused ? "Paused" : model.connected ? "Live" : "Closed"} />
        </section>

        <section className="rounded-xl border border-line bg-elevated p-4">
          <p className="font-mono text-xs text-faint">01</p>
          <h2 className="mt-1 font-serif text-2xl tracking-tight">Workspace</h2>
          <p className="mt-2 max-w-xl text-sm leading-relaxed text-muted">
            Pause stops new prompts. Threads already on this device stay put.
          </p>
          <div className="mt-4">
            <SwitchRow
              on={controls.paused}
              title="Pause sending"
              detail="The composer stays open, but nothing is sent."
              onToggle={(paused) => patchControls({ paused })}
            />
          </div>
        </section>

        <section className="rounded-xl border border-line bg-elevated p-4">
          <p className="font-mono text-xs text-faint">02</p>
          <h2 className="mt-1 font-serif text-2xl tracking-tight">Routes</h2>
          <p className="mt-2 max-w-xl text-sm leading-relaxed text-muted">
            Only Grok has a key on this server. Closing it fails the route instead of guessing another model.
            The others can be hidden, not opened.
          </p>
          <ul className="mt-4 space-y-2">
            <li>
              <SwitchRow
                on={controls.grokOpen}
                title="Grok 4.5"
                detail={controls.grokOpen ? "Live route is open." : "Closed. Prompts are not sent."}
                onToggle={(grokOpen) => patchControls({ grokOpen })}
              />
            </li>
            {MODELS.filter((item) => item.id !== "grok").map((item) => (
              <li key={item.id}>
                <SwitchRow
                  on={controls.shown[item.id]}
                  title={item.name}
                  detail="No key. Shown in the picker, still locked."
                  onToggle={(shown) => setShown(item.id as ModelId, shown)}
                />
              </li>
            ))}
          </ul>
        </section>

        <section className="rounded-xl border border-line bg-elevated p-4">
          <p className="font-mono text-xs text-faint">03</p>
          <h2 className="mt-1 font-serif text-2xl tracking-tight">Generation</h2>
          <label className="mt-4 block text-sm font-medium" htmlFor="system-prompt">
            System prompt
          </label>
          <textarea
            id="system-prompt"
            value={controls.systemPrompt}
            maxLength={800}
            rows={5}
            onChange={(event) => patchControls({ systemPrompt: event.target.value })}
            className="mt-2 w-full resize-none rounded-md border border-line bg-bg px-3 py-3 text-sm leading-relaxed outline-none"
          />
          <p className="mt-1 text-xs text-faint tabular-nums">{controls.systemPrompt.length} / 800</p>
          <p className="mt-4 text-sm font-medium">Temperature</p>
          <div className="mt-2 grid grid-cols-3 gap-2">
            {TEMPERATURES.map((option) => (
              <Choice
                key={option.label}
                selected={controls.temperature === option.value}
                label={option.label}
                onPick={() => patchControls({ temperature: option.value })}
              />
            ))}
          </div>
          <p className="mt-4 text-sm font-medium">Reply length</p>
          <div className="mt-2 grid grid-cols-3 gap-2">
            {LENGTHS.map((option) => (
              <Choice
                key={option.label}
                selected={controls.maxTokens === option.value}
                label={option.label}
                onPick={() => patchControls({ maxTokens: option.value })}
              />
            ))}
          </div>
        </section>

        <section className="rounded-xl border border-line bg-elevated p-4">
          <div className="flex items-end justify-between gap-3">
            <div>
              <p className="font-mono text-xs text-faint">04</p>
              <h2 className="mt-1 font-serif text-2xl tracking-tight">Threads</h2>
            </div>
            <button
              type="button"
              className="inline-flex h-11 items-center gap-2 rounded-md border border-line-strong px-3 text-sm font-medium hover:bg-subtle"
              onClick={() => saveJson("orvyneloa-threads.json", conversations)}
            >
              <Download className="size-4" />
              Export
            </button>
          </div>
          <ul className="mt-4 divide-y divide-line">
            {threads.map((thread) => (
              <li key={thread.id} className="flex items-center gap-2 py-2">
                <button
                  type="button"
                  className="min-w-0 flex-1 py-2 text-left"
                  onClick={() => {
                    select(thread.id);
                    void navigate({ to: "/" });
                  }}
                >
                  <span className="block truncate text-sm font-medium">{thread.title}</span>
                  <span className="mt-0.5 block text-xs text-faint tabular-nums">
                    {thread.messages.length} messages
                    {thread.updatedAt > 0
                      ? ` · ${formatDistanceToNow(thread.updatedAt, { addSuffix: true })}`
                      : ""}
                  </span>
                </button>
                <button
                  type="button"
                  className="inline-flex size-11 items-center justify-center rounded-md text-faint hover:bg-subtle hover:text-fg"
                  aria-label={`Export ${thread.title}`}
                  onClick={() =>
                    saveJson(`${thread.title.replace(/[^\w.-]+/g, "-").slice(0, 40) || "thread"}.json`, thread)
                  }
                >
                  <Download className="size-4" />
                </button>
                <button
                  type="button"
                  className="inline-flex size-11 items-center justify-center rounded-md text-faint hover:bg-subtle hover:text-danger"
                  aria-label={`Delete ${thread.title}`}
                  onClick={() => remove(thread.id)}
                >
                  <Trash2 className="size-4" />
                </button>
              </li>
            ))}
          </ul>
        </section>

        <section className="rounded-xl border border-line p-4 lg:col-span-2">
          <p className="font-mono text-xs text-faint">05</p>
          <h2 className="mt-1 font-serif text-2xl tracking-tight">Reset</h2>
          <div className="mt-4 flex flex-col gap-3 sm:flex-row">
            {resetArmed ? (
              <Confirm
                label="Reset controls"
                onYes={() => {
                  resetControls();
                  patchControls({ systemPrompt: DEFAULT_SYSTEM });
                  setResetArmed(false);
                }}
                onNo={() => setResetArmed(false)}
              />
            ) : (
              <button
                type="button"
                className="h-11 rounded-md border border-line-strong px-4 text-sm font-medium hover:bg-subtle"
                onClick={() => setResetArmed(true)}
              >
                Reset controls
              </button>
            )}
            {clearArmed ? (
              <Confirm
                label="Clear threads"
                danger
                onYes={() => {
                  clearAll();
                  setClearArmed(false);
                }}
                onNo={() => setClearArmed(false)}
              />
            ) : (
              <button
                type="button"
                className="h-11 rounded-md px-4 text-sm font-medium text-danger hover:bg-subtle"
                onClick={() => setClearArmed(true)}
              >
                Clear every thread
              </button>
            )}
          </div>
        </section>
      </main>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-line bg-elevated px-3 py-4">
      <p className="text-xs text-faint">{label}</p>
      <p className="mt-1 font-serif text-xl tracking-tight tabular-nums">{value}</p>
    </div>
  );
}

function Choice({ selected, label, onPick }: { selected: boolean; label: string; onPick: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onPick}
      className={`h-11 rounded-md text-sm font-medium ${
        selected ? "bg-accent text-accent-fg" : "border border-line bg-bg hover:bg-subtle"
      }`}
    >
      {label}
    </button>
  );
}

function Confirm({
  label,
  danger,
  onYes,
  onNo,
}: {
  label: string;
  danger?: boolean;
  onYes: () => void;
  onNo: () => void;
}) {
  return (
    <div className="flex h-11 items-center gap-3">
      <button type="button" className={`text-sm font-medium ${danger ? "text-danger" : "text-fg"}`} onClick={onYes}>
        {label}
      </button>
      <button type="button" className="text-sm text-muted" onClick={onNo}>
        Cancel
      </button>
    </div>
  );
}
