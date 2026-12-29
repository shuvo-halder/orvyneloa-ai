"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

import { ProviderKeysPanel } from "@/components/admin/provider-keys-panel";
import { Button } from "@/components/ui/button";
import { useTheme, type ThemePreference } from "@/lib/theme/theme-provider";
import { routingSettingsPatch } from "@/lib/validation/settings";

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
}

interface ModelOption {
  id: string;
  displayName: string;
  providerDisplayName: string;
  eligible: boolean;
}

export function AdminConsole() {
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
      if (!settingsRes.ok) throw new Error("Settings are unavailable.");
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
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Settings are unavailable.");
    }
  }, [setTheme]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  async function patch(partial: Record<string, unknown>) {
    if (!settings || saving) return;
    const previous = settings;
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
          if (data.error?.message) message = data.error.message;
        } catch {
          // Keep the generic message.
        }
        throw new Error(message);
      }
      const updated = (await response.json()) as SettingsResponse;
      setSettings(updated);
      setPromptDraft(updated.systemPrompt ?? "");
      setContextDraft(updated.contextTokenLimit ? String(updated.contextTokenLimit) : "");
      setOutputDraft(updated.maxOutputTokens ? String(updated.maxOutputTokens) : "");
      if (updated.theme) setTheme(updated.theme);
      setSavedAt(new Date().toLocaleTimeString());
    } catch (caught) {
      setSettings(previous);
      setError(caught instanceof Error ? caught.message : "Could not save settings.");
    } finally {
      setSaving(false);
    }
  }

  function saveLimits() {
    const context = contextDraft.trim();
    const output = outputDraft.trim();
    const contextTokenLimit = context ? Number(context) : null;
    const maxOutputTokens = output ? Number(output) : null;
    if (
      contextTokenLimit !== null &&
      (!Number.isInteger(contextTokenLimit) ||
        contextTokenLimit < 256 ||
        contextTokenLimit > 1_000_000)
    ) {
      setError("Context limit must be a whole number from 256 to 1,000,000.");
      return;
    }
    if (
      maxOutputTokens !== null &&
      (!Number.isInteger(maxOutputTokens) || maxOutputTokens < 1 || maxOutputTokens > 32_768)
    ) {
      setError("Max output must be a whole number from 1 to 32,768.");
      return;
    }
    void patch({ contextTokenLimit, maxOutputTokens });
  }

  function togglePolicy(field: "fallbackEnabled", next: boolean) {
    if (field === "fallbackEnabled" && next) {
      const ok = window.confirm(
        "Allow fallback to another provider? Conversation context may be sent there. This is recorded.",
      );
      if (!ok) return;
    }
    void patch(routingSettingsPatch(field, next));
  }

  return (
    <main className="mx-auto grid w-full max-w-6xl items-start gap-4 px-4 py-6 lg:grid-cols-2">
      <div className="lg:col-span-2">
        <Link
          href="/"
          className="text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
        >
          Back to chat
        </Link>
        <h1 className="mt-2 text-2xl tracking-tight">Admin</h1>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          Keys, routing, and workspace defaults. Changes go through the same settings and provider
          APIs as the rest of the app. A database is required.
        </p>
      </div>

      {error ? (
        <p
          role="alert"
          className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm lg:col-span-2"
        >
          {error}
        </p>
      ) : null}
      {savedAt ? (
        <p role="status" className="text-sm text-muted-foreground lg:col-span-2">
          Saved at {savedAt}.
        </p>
      ) : null}

      <section className="grid grid-cols-3 gap-3 lg:col-span-2">
        <Stat label="Free-only" value="Always on" />
        <Stat label="Fallback" value={settings ? (settings.fallbackEnabled ? "On" : "Off") : "—"} />
        <Stat label="Models" value={String(models.length)} />
      </section>

      <section className="flex flex-col gap-3 rounded-lg border border-border bg-card p-4">
        <h2 className="text-base font-medium">Routing</h2>
        <div className="flex min-h-11 w-full items-center gap-4 rounded-md border border-border px-3 py-3">
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-medium">Free-only is always on</span>
            <span className="mt-0.5 block text-xs text-muted-foreground">
              Paid and unknown-price models stay closed. A key only unlocks verified free models.
            </span>
          </span>
          <span className="text-xs text-muted-foreground">On</span>
        </div>
        <PolicyRow
          title="Provider fallback"
          detail="May send context to a second provider. Needs consent."
          on={settings?.fallbackEnabled ?? false}
          disabled={!settings || saving}
          onToggle={(next) => togglePolicy("fallbackEnabled", next)}
        />
        <PolicyRow
          title="Summarization"
          detail="Compress older context when a thread gets long."
          on={settings?.summarizationEnabled ?? false}
          disabled={!settings || saving}
          onToggle={(next) => void patch({ summarizationEnabled: next })}
        />
      </section>

      <section className="flex flex-col gap-3 rounded-lg border border-border bg-card p-4">
        <h2 className="text-base font-medium">Workspace</h2>
        <label className="flex flex-col gap-2 text-sm font-medium" htmlFor="admin-model">
          Default model
          <select
            id="admin-model"
            className="h-11 w-full rounded-md border border-input bg-background px-2 text-sm font-normal"
            value={settings?.defaultModelId ?? ""}
            disabled={!settings || saving}
            onChange={(event) => void patch({ defaultModelId: event.target.value || null })}
          >
            <option value="">No default</option>
            {models.map((model) => (
              <option key={model.id} value={model.id} disabled={!model.eligible}>
                {model.displayName} · {model.providerDisplayName}
                {model.eligible ? "" : " — unavailable"}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-2 text-sm font-medium" htmlFor="admin-theme">
          Theme
          <select
            id="admin-theme"
            className="h-11 w-full max-w-xs rounded-md border border-input bg-background px-2 text-sm font-normal"
            value={settings?.theme ?? "system"}
            disabled={!settings || saving}
            onChange={(event) => void patch({ theme: event.target.value })}
          >
            <option value="system">System</option>
            <option value="light">Light</option>
            <option value="dark">Dark</option>
          </select>
        </label>
        <label className="flex flex-col gap-2 text-sm font-medium" htmlFor="admin-prompt">
          System prompt
          <textarea
            id="admin-prompt"
            value={promptDraft}
            disabled={!settings || saving}
            onChange={(event) => setPromptDraft(event.target.value)}
            rows={5}
            maxLength={8000}
            className="w-full resize-none rounded-md border border-input bg-background px-3 py-3 text-sm font-normal leading-relaxed"
          />
        </label>
        <p className="text-xs text-muted-foreground tabular-nums">{promptDraft.length} / 8000</p>
        <div className="flex flex-wrap gap-4">
          <label className="flex flex-col gap-2 text-sm font-medium" htmlFor="admin-context">
            Context tokens
            <input
              id="admin-context"
              type="number"
              min={256}
              max={1000000}
              value={contextDraft}
              disabled={!settings || saving}
              onChange={(event) => setContextDraft(event.target.value)}
              placeholder="Model default"
              className="h-11 w-40 rounded-md border border-input bg-background px-2 text-sm font-normal"
            />
          </label>
          <label className="flex flex-col gap-2 text-sm font-medium" htmlFor="admin-output">
            Max output
            <input
              id="admin-output"
              type="number"
              min={1}
              max={32768}
              value={outputDraft}
              disabled={!settings || saving}
              onChange={(event) => setOutputDraft(event.target.value)}
              placeholder="Model default"
              className="h-11 w-40 rounded-md border border-input bg-background px-2 text-sm font-normal"
            />
          </label>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            disabled={!settings || saving}
            onClick={() => void patch({ systemPrompt: promptDraft.trim() ? promptDraft : null })}
          >
            Save prompt
          </Button>
          <Button
            type="button"
            variant="outline"
            disabled={!settings || saving}
            onClick={saveLimits}
          >
            Save limits
          </Button>
        </div>
      </section>

      <section className="flex flex-col gap-3 lg:col-span-2">
        <h2 className="text-base font-medium">Provider keys</h2>
        <ProviderKeysPanel embedded />
      </section>

      <section className="flex flex-wrap gap-3 text-sm lg:col-span-2">
        <Link href="/settings/usage" className="underline-offset-4 hover:underline">
          Usage
        </Link>
        <Link href="/settings/models" className="underline-offset-4 hover:underline">
          Model registry
        </Link>
        <Link href="/settings/data" className="underline-offset-4 hover:underline">
          Export and delete data
        </Link>
      </section>
    </main>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-border bg-card px-3 py-3">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-1 text-xl tabular-nums">{value}</p>
    </div>
  );
}

function PolicyRow({
  title,
  detail,
  on,
  disabled,
  onToggle,
}: {
  title: string;
  detail: string;
  on: boolean;
  disabled: boolean;
  onToggle: (next: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      disabled={disabled}
      onClick={() => onToggle(!on)}
      className="flex min-h-11 w-full items-center gap-4 rounded-md border border-border px-3 py-3 text-left hover:bg-accent disabled:opacity-50"
    >
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-medium">{title}</span>
        <span className="mt-0.5 block text-xs text-muted-foreground">{detail}</span>
      </span>
      <span className="text-xs text-muted-foreground">{on ? "On" : "Off"}</span>
    </button>
  );
}
