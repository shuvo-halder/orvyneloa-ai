import { defaultControls, resolveModel, visibleModels } from "@/lib/controls";
import { useChatStore } from "@/lib/chat-store";
import type { ModelId } from "@/lib/models";

export function ModelList({ onPick }: { onPick?: () => void }) {
  const modelId = useChatStore((state) => state.modelId);
  const controlsState = useChatStore((state) => state.controls);
  const controls = controlsState ?? defaultControls();
  const setModel = useChatStore((state) => state.setModel);
  const models = visibleModels(controls, modelId);

  return (
    <ul className="space-y-2">
      {models.map((model) => {
        const resolved = resolveModel(model.id, controls);
        const selected = model.id === modelId;
        return (
          <li key={model.id}>
            <button
              type="button"
              aria-pressed={selected}
              onClick={() => {
                setModel(model.id as ModelId);
                onPick?.();
              }}
              className={`flex w-full items-center gap-3 rounded-md border px-3 py-3 text-left ${
                selected ? "border-line-strong bg-elevated" : "border-line bg-transparent hover:bg-elevated"
              }`}
            >
              <span
                className={`size-2 shrink-0 rounded-pill ${resolved.connected ? "bg-ok" : "bg-line-strong"}`}
                aria-hidden="true"
              />
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-medium">{resolved.name}</span>
                <span className="block text-xs text-faint">{resolved.provider}</span>
              </span>
              <span className="text-xs text-muted">{resolved.connected ? "Live" : "Locked"}</span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}