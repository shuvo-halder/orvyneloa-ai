"use client";

import { useEffect, useState } from "react";

import { MOCK_MODELS } from "@/lib/chat/mock-store";
import { parseModelSelection, writeModelSelection, type ModelSelection } from "@/lib/chat/sse";

interface ModelOption {
  id: string;
  providerSlug: string;
  providerDisplayName: string;
  modelKey: string;
  displayName: string;
  eligible: boolean;
  reasons: string[];
}

const AUTO_VALUE = "auto";

/**
 * Model selector (MN-P04-008). Loads the eligible catalog from
 * /api/models (server-evaluated free-only/consent policy). When the
 * API is unavailable (development without a database), falls back to
 * the labeled mock catalog so the preview remains usable.
 */
export function ModelSelector() {
  const [options, setOptions] = useState<ModelOption[] | null>(null);
  const [selection, setSelection] = useState<ModelSelection>(() => parseModelSelection(null));

  useEffect(() => {
    queueMicrotask(() => {
      try {
        setSelection(parseModelSelection(window.localStorage.getItem("orvyneloa.modelSelection")));
      } catch {
        // Keep the mock default.
      }
    });

    let cancelled = false;
    fetch("/api/models", { headers: { Accept: "application/json" } })
      .then(async (response) => {
        if (!response.ok) throw new Error("models unavailable");
        const data = (await response.json()) as { items: ModelOption[] };
        if (!cancelled) setOptions(data.items);
      })
      .catch(() => {
        if (!cancelled) setOptions(null);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  function onChange(value: string) {
    const next: ModelSelection =
      value === AUTO_VALUE
        ? { mode: "auto" }
        : {
            mode: "manual",
            providerSlug: value.split("::")[0],
            modelKey: value.split("::")[1],
          };
    setSelection(next);
    writeModelSelection(next);
  }

  const selectValue =
    selection.mode === "auto"
      ? AUTO_VALUE
      : `${selection.providerSlug ?? "mock"}::${selection.modelKey ?? "mock-fast"}`;

  // Issue #79: a stored selection missing from the catalog gets a
  // disabled placeholder option instead of a blank/mismatched value.
  const knownValues = new Set<string>([
    AUTO_VALUE,
    ...(options === null
      ? MOCK_MODELS.map((model) => `${model.providerSlug}::${model.modelKey}`)
      : options.map((model) => `${model.providerSlug}::${model.modelKey}`)),
  ]);
  const unknownSelection = !knownValues.has(selectValue);

  return (
    <>
      <label className="sr-only" htmlFor="model-selector">
        Model
      </label>
      <select
        id="model-selector"
        value={selectValue}
        onChange={(event) => onChange(event.target.value)}
        className="h-10 max-w-44 truncate rounded-md border border-input bg-background px-2 text-sm sm:max-w-none"
      >
        <option value={AUTO_VALUE}>Auto (free-only rules)</option>
        {unknownSelection ? (
          <option value={selectValue} disabled>
            {selection.providerSlug ?? "mock"} · {selection.modelKey ?? "mock-fast"} — unavailable
            (not in catalog)
          </option>
        ) : null}
        {options === null ? (
          MOCK_MODELS.map((model) => (
            <option key={model.id} value={`${model.providerSlug}::${model.modelKey}`}>
              {model.label} (mock)
            </option>
          ))
        ) : options.length === 0 ? (
          <option value="" disabled>
            No models available
          </option>
        ) : (
          options.map((model) => {
            const value = `${model.providerSlug}::${model.modelKey}`;
            const suffix = model.eligible ? "" : ` — unavailable (${model.reasons.join(", ")})`;
            return (
              <option key={model.id} value={value} disabled={!model.eligible}>
                {model.displayName} · {model.providerDisplayName}
                {suffix}
              </option>
            );
          })
        )}
      </select>
    </>
  );
}
