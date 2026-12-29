import * as Dialog from "@radix-ui/react-dialog";
import { Link } from "@tanstack/react-router";
import { Menu, Settings, X } from "lucide-react";
import { useEffect, useState } from "react";
import { Composer } from "@/components/composer";
import { ModelList } from "@/components/model-list";
import { Sidebar } from "@/components/sidebar";
import { Thread } from "@/components/thread";
import { activeThread, useChatStore, type ChatMessage } from "@/lib/chat-store";
import { defaultControls, resolveModel } from "@/lib/controls";
import { useSend } from "@/lib/use-send";

export function Workspace() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [modelsOpen, setModelsOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const thread = useChatStore((state) => activeThread(state));
  const modelId = useChatStore((state) => state.modelId);
  const controls = useChatStore((state) => state.controls);
  const model = resolveModel(modelId, controls ?? defaultControls());
  const paused = (controls ?? defaultControls()).paused;
  const clearAll = useChatStore((state) => state.clearAll);
  const truncateFrom = useChatStore((state) => state.truncateFrom);
  const { send, stop, streaming, error } = useSend();
  const [confirmClear, setConfirmClear] = useState(false);

  useEffect(() => {
    void useChatStore.persist.rehydrate();
  }, []);

  function submit(text = draft) {
    const next = text.trim();
    if (!next) return;
    setDraft("");
    void send(next);
  }

  function edit(message: ChatMessage) {
    setDraft(message.content);
    truncateFrom(message.id);
  }

  function retry() {
    const messages = activeThread(useChatStore.getState()).messages;
    const lastUser = [...messages].reverse().find((message) => message.role === "user");
    if (!lastUser) return;
    truncateFrom(lastUser.id);
    void send(lastUser.content);
  }

  return (
    <div className="flex h-dvh overflow-hidden bg-bg text-fg">
      <aside className="hidden w-72 shrink-0 border-r border-line bg-sidebar md:flex">
        <Sidebar />
      </aside>

      {menuOpen ? (
        <div className="fixed inset-0 z-40 md:hidden">
          <button
            type="button"
            className="absolute inset-0 bg-fg/20"
            aria-label="Close menu"
            onClick={() => setMenuOpen(false)}
          />
          <div className="sheet-in absolute inset-y-0 left-0 flex w-72 bg-sidebar">
            <Sidebar onNavigate={() => setMenuOpen(false)} />
          </div>
        </div>
      ) : null}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 shrink-0 items-center gap-2 border-b border-line px-3">
          <button
            type="button"
            className="inline-flex size-11 items-center justify-center rounded-md hover:bg-subtle md:hidden"
            aria-label="Open threads"
            onClick={() => setMenuOpen(true)}
          >
            <Menu className="size-5" />
          </button>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium">{thread.title}</p>
          </div>
          <Link
            to="/admin"
            aria-label="Admin"
            className="inline-flex size-11 items-center justify-center rounded-md hover:bg-subtle"
          >
            <Settings className="size-5" />
          </Link>
          <button
            type="button"
            className="inline-flex h-9 items-center gap-2 rounded-pill border border-line px-3 text-xs font-medium hover:bg-subtle xl:hidden"
            onClick={() => setModelsOpen(true)}
          >
            <span className={`size-1.5 rounded-pill ${model.connected ? "bg-ok" : "bg-line-strong"}`} />
            {model.name}
          </button>
        </header>
        {paused ? (
          <p className="border-b border-line bg-subtle px-4 py-2 text-center text-sm text-muted">
            Sending is paused. Resume it from the admin panel.
          </p>
        ) : null}

        <Thread onPrompt={submit} onEdit={edit} onRetry={retry} />
        <Composer
          value={draft}
          onChange={setDraft}
          onSend={() => submit()}
          onStop={stop}
          streaming={streaming}
          error={error}
        />
      </div>

      <aside className="hidden w-72 shrink-0 flex-col border-l border-line bg-sidebar xl:flex">
        <div className="px-4 pt-5 pb-3">
          <p className="text-xs font-medium tracking-widest text-faint uppercase">Models</p>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            A route opens only when the provider is connected. Unknown keys stay closed.
          </p>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-3">
          <ModelList />
        </div>
        <div className="border-t border-line px-4 py-4">
          <p className="text-xs leading-relaxed text-faint">
            Threads stay in this browser. Prompts leave only for a connected model.
          </p>
          <ClearThreads confirm={confirmClear} setConfirm={setConfirmClear} onClear={clearAll} />
        </div>
      </aside>

      <Dialog.Root open={modelsOpen} onOpenChange={setModelsOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-40 bg-fg/20" />
          <Dialog.Content className="sheet-in fixed inset-y-0 right-0 z-50 flex w-full max-w-sm flex-col bg-sidebar outline-none">
            <div className="flex items-center justify-between px-4 pt-4">
              <Dialog.Title className="font-serif text-2xl tracking-tight">Models</Dialog.Title>
              <Dialog.Close className="inline-flex size-11 items-center justify-center rounded-md hover:bg-subtle" aria-label="Close">
                <X className="size-5" />
              </Dialog.Close>
            </div>
            <Dialog.Description className="px-4 pt-1 pb-4 text-sm text-muted">
              Locked providers do not receive the prompt.
            </Dialog.Description>
            <div className="min-h-0 flex-1 overflow-y-auto px-3">
              <ModelList onPick={() => setModelsOpen(false)} />
            </div>
            <div className="px-4 py-4">
              <ClearThreads confirm={confirmClear} setConfirm={setConfirmClear} onClear={clearAll} />
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  );
}

function ClearThreads({
  confirm,
  setConfirm,
  onClear,
}: {
  confirm: boolean;
  setConfirm: (value: boolean) => void;
  onClear: () => void;
}) {
  if (!confirm) {
    return (
      <button
        type="button"
        className="mt-3 text-xs text-faint underline decoration-line-strong underline-offset-4 hover:text-fg"
        onClick={() => setConfirm(true)}
      >
        Clear threads on this device
      </button>
    );
  }
  return (
    <div className="mt-3 flex items-center gap-3">
      <button
        type="button"
        className="text-xs font-medium text-danger"
        onClick={() => {
          onClear();
          setConfirm(false);
        }}
      >
        Clear all
      </button>
      <button type="button" className="text-xs text-muted" onClick={() => setConfirm(false)}>
        Cancel
      </button>
    </div>
  );
}
