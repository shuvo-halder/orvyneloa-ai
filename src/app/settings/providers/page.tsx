"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { routingSettingsPatch } from "@/lib/validation/settings";

interface ProviderItem {
  slug: string;
  displayName: string;
  adapterKind: string;
  isEnabled: boolean;
  requiresConsent: boolean;
  consented: boolean;
  consentedAt: string | null;
  seeded: boolean;
  notes?: string | null;
  modelCount?: number;
  latestPricingVerifiedAt?: string | null;
}

interface SettingsState {
  freeOnly: boolean;
  fallbackEnabled: boolean;
  summarizationEnabled?: boolean;
}

/**
 * Provider management + consent + fallback foundation (MN-P04-008).
 * Full settings experience lands in Phase 06 (MN-P06-001/002).
 */
export default function ProviderSettingsPage() {
  const [providers, setProviders] = useState<ProviderItem[] | null>(null);
  const [settings, setSettings] = useState<SettingsState | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busySlug, setBusySlug] = useState<string | null>(null);
  const [savingSettings, setSavingSettings] = useState(false);
  const settingsSeqRef = useRef(0);

  const load = useCallback(async () => {
    try {
      const [providersRes, settingsRes] = await Promise.all([
        fetch("/api/providers"),
        fetch("/api/settings"),
      ]);
      if (!providersRes.ok || !settingsRes.ok) {
        throw new Error("unavailable");
      }
      const providersData = (await providersRes.json()) as { items: ProviderItem[] };
      const settingsData = (await settingsRes.json()) as SettingsState;
      setError(null);
      setProviders(providersData.items);
      setSettings(settingsData);
    } catch {
      setError(
        "Provider settings are unavailable. A running database is required (see docs/PROGRESS.md).",
      );
    }
  }, []);

  useEffect(() => {
    // Mount-time data fetch: state updates land after the awaited
    // responses, synchronizing with an external system (the API).
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  async function toggleConsent(provider: ProviderItem) {
    setBusySlug(provider.slug);
    setError(null);
    try {
      const response = await fetch(`/api/providers/${encodeURIComponent(provider.slug)}/consent`, {
        method: provider.consented ? "DELETE" : "POST",
      });
      if (!response.ok) throw new Error("consent failed");
      await load();
    } catch {
      setError("Could not update consent. A running database is required.");
    } finally {
      setBusySlug(null);
    }
  }

  async function toggleProviderEnabled(provider: ProviderItem) {
    setBusySlug(provider.slug);
    setError(null);
    try {
      const response = await fetch(`/api/providers/${encodeURIComponent(provider.slug)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isEnabled: !provider.isEnabled }),
      });
      if (!response.ok) {
        let message = "Could not update provider.";
        try {
          const data = (await response.json()) as { error?: { message?: string } };
          if (data?.error?.message) message = data.error.message;
        } catch {
          // Generic fallback.
        }
        throw new Error(message);
      }
      await load();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not update provider.");
    } finally {
      setBusySlug(null);
    }
  }

  async function patchSettings(
    patch: Partial<SettingsState> & {
      confirmFreeOnlyDisable?: boolean;
      confirmFallbackConsent?: boolean;
    },
  ) {
    if (!settings || savingSettings) return;
    // Issue #52: sequence guard so a stale rollback cannot overwrite
    // a newer successful save; busy state blocks overlapping PATCHes.
    const seq = ++settingsSeqRef.current;
    const previous = settings;
    setSavingSettings(true);
    setSettings({ ...settings, ...patch });
    setError(null);
    try {
      const response = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      if (!response.ok) {
        // Surface the server's real reason (issue #52: the old generic
        // "database required" message hid 422 confirmation errors).
        let message = "Could not save settings.";
        try {
          const data = (await response.json()) as { error?: { message?: string } };
          if (data?.error?.message) message = data.error.message;
        } catch {
          // Generic fallback.
        }
        throw new Error(message);
      }
      const updated = (await response.json()) as SettingsState;
      if (settingsSeqRef.current === seq) setSettings(updated);
    } catch (caught) {
      if (settingsSeqRef.current === seq) {
        setSettings(previous);
        setError(caught instanceof Error ? caught.message : "Could not save settings.");
      }
    } finally {
      if (settingsSeqRef.current === seq) setSavingSettings(false);
    }
  }

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Provider settings</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          External providers are disabled until their access, pricing, privacy policy, and model
          availability are verified. Selected conversation context is sent to the active provider.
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

      <section aria-labelledby="providers-heading" className="flex flex-col gap-3">
        <h2 id="providers-heading" className="text-base font-medium">
          Providers
        </h2>
        {providers === null && !error ? (
          <p className="text-sm text-muted-foreground">Loading providers…</p>
        ) : null}
        {providers?.map((provider) => (
          <div
            key={provider.slug}
            className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-card px-4 py-3"
          >
            <div>
              <p className="text-sm font-medium">{provider.displayName}</p>
              <p className="text-xs text-muted-foreground">
                {provider.slug} · {provider.adapterKind} ·{" "}
                {provider.isEnabled ? "enabled" : "disabled"} · {provider.modelCount ?? 0} model(s)
                {provider.latestPricingVerifiedAt
                  ? ` · pricing verified ${provider.latestPricingVerifiedAt.slice(0, 10)}`
                  : " · pricing not verified"}
                {provider.requiresConsent
                  ? provider.consented
                    ? " · consent granted"
                    : " · consent required"
                  : " · no consent needed"}
              </p>
              {provider.notes ? (
                <p className="mt-1 text-xs text-muted-foreground">{provider.notes}</p>
              ) : null}
            </div>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => void toggleProviderEnabled(provider)}
                disabled={busySlug === provider.slug}
              >
                {provider.isEnabled ? "Disable" : "Enable"}
              </Button>
              {provider.requiresConsent ? (
                <Button
                  type="button"
                  variant={provider.consented ? "outline" : "default"}
                  onClick={() => toggleConsent(provider)}
                  disabled={busySlug === provider.slug}
                >
                  {busySlug === provider.slug
                    ? "Saving…"
                    : provider.consented
                      ? "Revoke consent"
                      : "Grant consent"}
                </Button>
              ) : null}
            </div>
          </div>
        ))}
      </section>

      <section aria-labelledby="routing-heading" className="flex flex-col gap-3">
        <h2 id="routing-heading" className="text-base font-medium">
          Routing policy
        </h2>
        <label className="flex items-start gap-3 rounded-lg border border-border bg-card px-4 py-3 text-sm">
          <input
            type="checkbox"
            className="mt-0.5 size-4"
            checked={settings?.freeOnly ?? true}
            disabled={!settings || savingSettings}
            onChange={(event) => {
              const next = event.target.checked;
              if (
                !next &&
                !window.confirm(
                  "Disable free-only mode? Paid or unknown-price models may then be used and charged by providers.",
                )
              ) {
                return;
              }
              void patchSettings(routingSettingsPatch("freeOnly", next));
            }}
          />
          <span>
            <span className="font-medium">Free-only mode (default on)</span>
            <span className="block text-xs text-muted-foreground">
              Unknown or paid pricing is ineligible. Application filtering cannot guarantee zero
              provider charges.
            </span>
          </span>
        </label>
        <label className="flex items-start gap-3 rounded-lg border border-border bg-card px-4 py-3 text-sm">
          <input
            type="checkbox"
            className="mt-0.5 size-4"
            checked={settings?.summarizationEnabled ?? false}
            disabled={!settings || savingSettings}
            onChange={(event) => void patchSettings({ summarizationEnabled: event.target.checked })}
          />
          <span>
            <span className="font-medium">Summarize older context (off by default)</span>
            <span className="block text-xs text-muted-foreground">
              Local extractive summaries only — no provider call and no cost. Original messages are
              always preserved.
            </span>
          </span>
        </label>
        <label className="flex items-start gap-3 rounded-lg border border-border bg-card px-4 py-3 text-sm">
          <input
            type="checkbox"
            className="mt-0.5 size-4"
            checked={settings?.fallbackEnabled ?? false}
            disabled={!settings || savingSettings}
            onChange={(event) => {
              const next = event.target.checked;
              if (
                next &&
                !window.confirm(
                  "Enable provider fallback? If the selected provider fails before streaming starts, the request may be retried through another consented eligible provider.",
                )
              ) {
                return;
              }
              void patchSettings(routingSettingsPatch("fallbackEnabled", next));
            }}
          />
          <span>
            <span className="font-medium">Provider fallback (default off)</span>
            <span className="block text-xs text-muted-foreground">
              Only before streaming starts, only to a consented eligible provider, and never to
              bypass rate limits or exhausted quotas.
            </span>
          </span>
        </label>
      </section>
    </main>
  );
}
