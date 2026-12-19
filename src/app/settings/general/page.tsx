"use client";

import { useCallback, useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { useTheme, type ThemePreference } from "@/lib/theme/theme-provider";

interface SettingsResponse {
  defaultProviderId: string | null;
  defaultModelId: string | null;
  systemPrompt: string | null;
  contextTokenLimit: number | null;
  maxOutputTokens: number | null;
  theme: ThemePreference;
  freeOnly: boolean;
  fallbackEnabled: boolean;
  summarizationEnabled: boolean;
  fallbackConsentedAt: string | null;
  freeOnlyDisabledConfirmedAt: string | null;
}

interface ModelOption {
  id: string;
  modelKey: string;
  displayName: string;
  providerDisplayName: string;
  eligible: boolean;
}

/**
 * General settings (MN-P06-001; system-prompt/context section in
 * MN-P06-004). Persists via /api/settings; theme also applies locally.
 */
export default function GeneralSettingsPage() {
  const { setTheme } = useTheme();
  const [settings, setSettings] = useState<SettingsResponse | null>(null);
  const [models, setModels] = useState<ModelOption[]>([]);
  const [promptDraft, setPromptDraft] = useState("");
  const [contextDraft, setContextDraft] = useState("");
  const [outputDraft, setOutputDraft] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [savedAt, setSavedAt] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const [settingsRes, modelsRes] = await Promise.all([
        fetch("/api/settings"),
        fetch("/api/models"),
      ]);
      if (!settingsRes.ok) throw new Error("settings unavailable");
      const data = (await settingsRes.json()) as SettingsResponse;
      setSettings(data);
      setPromptDraft(data.systemPrompt ?? "");
      setContextDraft(data.contextTokenLimit ? String(data.contextTokenLimit) : "");
      setOutputDraft(data.maxOutputTokens ? String(data.maxOutputTokens) : "");
      setTheme(data.theme);
      if (modelsRes.ok) {
        const modelsData = (await modelsRes.json()) as { items: ModelOption[] };
        setModels(modelsData.items);
      }
      setError(null);
    } catch {
      setError("Settings are unavailable. A running database is required (see docs/PROGRESS.md).");
    }
  }, [setTheme]);

  useEffect(() => {
    // Mount-time fetch of persisted settings (external sync); updates
    // land after responses resolve.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  async function patch(partial: Record<string, unknown>) {
    if (!settings) return;
    const previous = settings;
    setSettings({ ...settings, ...partial });
    setSaving(true);
    setError(null);
    setSavedAt(null);
    try {
      const response = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(partial),
      });
      if (!response.ok) {
        let message = "Could not save settings.";
        try {
          const data = (await response.json()) as { error?: { message?: string } };
          if (data?.error?.message) message = data.error.message;
        } catch {
          // Generic fallback message.
        }
        throw new Error(message);
      }
      const updated = (await response.json()) as SettingsResponse;
      setSettings(updated);
      if (updated.theme) setTheme(updated.theme);
      setSavedAt(new Date().toLocaleTimeString());
    } catch (caught) {
      setSettings(previous);
      setError(caught instanceof Error ? caught.message : "Could not save settings.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">General settings</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Defaults apply to new conversations and automatic model selection.
        </p>
      </div>

      {error ? (
        <p
          role="alert"
          className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm"
        >
          {error}
        </p>
      ) : null}
      {savedAt ? (
        <p role="status" className="text-sm text-muted-foreground">
          Saved at {savedAt}.
        </p>
      ) : null}

      <section
        aria-labelledby="defaults-heading"
        className="flex flex-col gap-4 rounded-lg border border-border bg-card p-4"
      >
        <h2 id="defaults-heading" className="text-base font-medium">
          Defaults
        </h2>

        <div className="flex flex-col gap-2">
          <label htmlFor="default-model" className="text-sm font-medium">
            Default model
          </label>
          <select
            id="default-model"
            className="h-10 w-full max-w-sm rounded-md border border-input bg-background px-2 text-sm"
            value={settings?.defaultModelId ?? ""}
            disabled={!settings || saving}
            onChange={(event) => void patch({ defaultModelId: event.target.value || null })}
          >
            <option value="">No default (use conversation selection)</option>
            {models.map((model) => (
              <option key={model.id} value={model.id} disabled={!model.eligible}>
                {model.displayName} · {model.providerDisplayName}
                {model.eligible ? "" : " — unavailable"}
              </option>
            ))}
          </select>
          <p className="text-xs text-muted-foreground">
            Registry models appear after database seeding; unavailable models stay disabled with
            their eligibility reason in the chat model selector.
          </p>
        </div>

        <div className="flex flex-col gap-2">
          <label htmlFor="theme-select" className="text-sm font-medium">
            Theme
          </label>
          <select
            id="theme-select"
            className="h-10 w-full max-w-xs rounded-md border border-input bg-background px-2 text-sm"
            value={settings?.theme ?? "system"}
            disabled={!settings || saving}
            onChange={(event) => void patch({ theme: event.target.value })}
          >
            <option value="system">System</option>
            <option value="light">Light</option>
            <option value="dark">Dark</option>
          </select>
          <p className="text-xs text-muted-foreground">
            Saved to your account; the header theme button writes to the same setting.
          </p>
        </div>
      </section>

      <section
        aria-labelledby="context-heading"
        className="flex flex-col gap-4 rounded-lg border border-border bg-card p-4"
      >
        <h2 id="context-heading" className="text-base font-medium">
          Prompt and limits
        </h2>

        <div className="flex flex-col gap-2">
          <label htmlFor="system-prompt" className="text-sm font-medium">
            System prompt (applies unless a conversation overrides it)
          </label>
          <textarea
            id="system-prompt"
            value={promptDraft}
            disabled={!settings || saving}
            onChange={(event) => setPromptDraft(event.target.value)}
            rows={4}
            maxLength={8000}
            placeholder="You are a helpful assistant…"
            className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
          />
          <p className="text-xs text-muted-foreground">
            {promptDraft.length}/8000 characters. Sent only to the selected provider for new turns.
          </p>
          <div>
            <Button
              type="button"
              variant="outline"
              disabled={!settings || saving}
              onClick={() => void patch({ systemPrompt: promptDraft.trim() ? promptDraft : null })}
            >
              Save system prompt
            </Button>
          </div>
        </div>

        <div className="flex flex-wrap gap-4">
          <div className="flex flex-col gap-2">
            <label htmlFor="context-limit" className="text-sm font-medium">
              Context token limit
            </label>
            <input
              id="context-limit"
              type="number"
              min={256}
              max={1000000}
              value={contextDraft}
              disabled={!settings || saving}
              onChange={(event) => setContextDraft(event.target.value)}
              placeholder="Model default"
              className="h-10 w-44 rounded-md border border-input bg-background px-2 text-sm"
            />
          </div>
          <div className="flex flex-col gap-2">
            <label htmlFor="output-limit" className="text-sm font-medium">
              Max output tokens
            </label>
            <input
              id="output-limit"
              type="number"
              min={1}
              max={32768}
              value={outputDraft}
              disabled={!settings || saving}
              onChange={(event) => setOutputDraft(event.target.value)}
              placeholder="Model default"
              className="h-10 w-44 rounded-md border border-input bg-background px-2 text-sm"
            />
          </div>
        </div>
        <p className="text-xs text-muted-foreground">
          Values are clamped to the selected model&apos;s limits at request time (with output and
          safety margins reserved). Provider-specific parameters such as temperature are not exposed
          because support varies by provider.
        </p>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            disabled={!settings || saving}
            onClick={() =>
              void patch({
                contextTokenLimit: contextDraft.trim() ? Number(contextDraft) : null,
                maxOutputTokens: outputDraft.trim() ? Number(outputDraft) : null,
              })
            }
          >
            Save limits
          </Button>
          <Button
            type="button"
            variant="ghost"
            disabled={!settings || saving}
            onClick={() => {
              if (
                window.confirm(
                  "Reset system prompt and limits to defaults? Conversation history is not affected.",
                )
              ) {
                setPromptDraft("");
                setContextDraft("");
                setOutputDraft("");
                void patch({ systemPrompt: null, contextTokenLimit: null, maxOutputTokens: null });
              }
            }}
          >
            Reset prompt and limits
          </Button>
        </div>
      </section>

      <section
        aria-labelledby="policy-heading"
        className="flex flex-col gap-3 rounded-lg border border-border bg-card p-4"
      >
        <h2 id="policy-heading" className="text-base font-medium">
          Safety policy
        </h2>
        <label className="flex items-start gap-3 text-sm">
          <input
            type="checkbox"
            className="mt-0.5 size-4"
            checked={settings?.freeOnly ?? true}
            disabled={!settings || saving}
            onChange={(event) => {
              const next = event.target.checked;
              if (!next) {
                const confirmed = window.confirm(
                  "Disable free-only mode? Paid or unknown-price models may then be used and charged by providers.",
                );
                if (!confirmed) return;
                void patch({ freeOnly: false, confirmFreeOnlyDisable: true });
              } else {
                void patch({ freeOnly: true });
              }
            }}
          />
          <span>
            <span className="font-medium">Free-only mode (default on, fail-closed)</span>
            <span className="block text-xs text-muted-foreground">
              Unknown pricing is ineligible and verification goes stale after 30 days. This cannot
              guarantee zero provider charges.
            </span>
          </span>
        </label>
        <label className="flex items-start gap-3 text-sm">
          <input
            type="checkbox"
            className="mt-0.5 size-4"
            checked={settings?.fallbackEnabled ?? false}
            disabled={!settings || saving}
            onChange={(event) => {
              const next = event.target.checked;
              if (next) {
                const confirmed = window.confirm(
                  "Enable provider fallback? If the selected provider fails before streaming starts, the request may be retried through another consented eligible provider.",
                );
                if (!confirmed) return;
                void patch({ fallbackEnabled: true, confirmFallbackConsent: true });
              } else {
                void patch({ fallbackEnabled: false });
              }
            }}
          />
          <span>
            <span className="font-medium">Provider fallback (default off)</span>
            <span className="block text-xs text-muted-foreground">
              Only before streaming starts, only to a consented eligible provider, and never to
              bypass rate limits or exhausted quotas.
              {settings?.fallbackConsentedAt
                ? ` Consent recorded ${new Date(settings.fallbackConsentedAt).toLocaleString()}.`
                : ""}
            </span>
          </span>
        </label>
        <label className="flex items-start gap-3 text-sm">
          <input
            type="checkbox"
            className="mt-0.5 size-4"
            checked={settings?.summarizationEnabled ?? false}
            disabled={!settings || saving}
            onChange={(event) => void patch({ summarizationEnabled: event.target.checked })}
          />
          <span>
            <span className="font-medium">Summarize older context (default off)</span>
            <span className="block text-xs text-muted-foreground">
              Local extractive summaries only — no provider call or cost; originals preserved.
            </span>
          </span>
        </label>
      </section>

      <Button
        type="button"
        variant="outline"
        className="self-start"
        disabled={!settings || saving}
        onClick={() => void load()}
      >
        Reload settings
      </Button>
    </main>
  );
}
