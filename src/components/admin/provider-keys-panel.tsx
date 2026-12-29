"use client";

import { useCallback, useEffect, useState } from "react";

import { Button } from "@/components/ui/button";

interface ProviderKeyItem {
  slug: string;
  displayName: string;
  isEnabled: boolean;
  consented: boolean;
  hasKey: boolean;
  keyMasked: string | null;
  keyAddedAt: string | null;
  keySource: "database" | "environment" | null;
  keyHelpUrl: string;
  consentNote: string;
  masterKeyConfigured: boolean;
}

interface CardState {
  apiKey: string;
  consent: boolean;
  busy: boolean;
  message: string | null;
  messageOk: boolean;
}

const emptyCard: CardState = {
  apiKey: "",
  consent: false,
  busy: false,
  message: null,
  messageOk: false,
};

/**
 * Admin panel for provider API keys (2026-12-24). Keys are write-only:
 * the panel only ever shows the masked last-4 returned by the API.
 */
export function ProviderKeysPanel({ embedded = false }: { embedded?: boolean }) {
  const [items, setItems] = useState<ProviderKeyItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cards, setCards] = useState<Record<string, CardState>>({});

  const load = useCallback(async () => {
    try {
      const response = await fetch("/api/admin/providers");
      if (!response.ok) throw new Error("unavailable");
      const data = (await response.json()) as { items: ProviderKeyItem[] };
      setItems(data.items);
      setError(null);
    } catch {
      setError("Provider key settings are unavailable. A running database is required.");
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  function card(slug: string): CardState {
    return cards[slug] ?? emptyCard;
  }

  function patchCard(slug: string, patch: Partial<CardState>) {
    setCards((previous) => ({
      ...previous,
      [slug]: { ...(previous[slug] ?? emptyCard), ...patch },
    }));
  }

  async function act(item: ProviderKeyItem, action: "save" | "delete" | "toggle" | "test") {
    const state = card(item.slug);
    patchCard(item.slug, { busy: true, message: null });
    try {
      let response: Response;
      if (action === "save") {
        response = await fetch(`/api/admin/providers/${item.slug}/key`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            apiKey: state.apiKey.trim(),
            consent: state.consent || item.consented,
          }),
        });
      } else if (action === "delete") {
        if (!window.confirm(`Delete the saved ${item.displayName} API key?`)) {
          patchCard(item.slug, { busy: false });
          return;
        }
        response = await fetch(`/api/admin/providers/${item.slug}/key`, { method: "DELETE" });
      } else if (action === "toggle") {
        response = await fetch(`/api/admin/providers/${item.slug}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            isEnabled: !item.isEnabled,
            consent: state.consent || item.consented,
          }),
        });
      } else {
        response = await fetch(`/api/admin/providers/${item.slug}/test`, { method: "POST" });
      }

      const data = (await response.json().catch(() => ({}))) as {
        error?: { message?: string };
        ok?: boolean;
        message?: string;
        keyMasked?: string;
      };
      if (!response.ok) {
        throw new Error(data.error?.message ?? "Request failed.");
      }

      const messages: Record<typeof action, string> = {
        save: `Key saved (${data.keyMasked ?? "masked"}) and ${item.displayName} enabled.`,
        delete: "Key deleted.",
        toggle: item.isEnabled ? `${item.displayName} disabled.` : `${item.displayName} enabled.`,
        test: data.message ?? (data.ok ? "Connection OK." : "Connection failed."),
      };
      patchCard(item.slug, {
        busy: false,
        apiKey: "",
        message: messages[action],
        messageOk: action === "test" ? Boolean(data.ok) : true,
      });
      await load();
    } catch (caught) {
      patchCard(item.slug, {
        busy: false,
        message: caught instanceof Error ? caught.message : "Request failed.",
        messageOk: false,
      });
    }
  }

  const content = (
    <>
      {embedded ? null : (
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Admin — API keys</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Add provider API keys here. Keys are encrypted on the server and never shown again —
            only the last 4 characters. Saving a key enables that provider; free-only mode still
            applies, so only verified-free models can run.
          </p>
        </div>
      )}

      {error ? (
        <p
          role="alert"
          className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm"
        >
          {error}
        </p>
      ) : null}
      {items === null && !error ? (
        <p className="text-sm text-muted-foreground">Loading providers…</p>
      ) : null}

      {items?.map((item) => {
        const state = card(item.slug);
        return (
          <section
            key={item.slug}
            aria-labelledby={`provider-${item.slug}`}
            className="flex flex-col gap-3 rounded-lg border border-border bg-card px-4 py-4"
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h2 id={`provider-${item.slug}`} className="text-base font-medium">
                  {item.displayName}
                </h2>
                <p className="text-xs text-muted-foreground">
                  {item.isEnabled ? "enabled" : "disabled"} ·{" "}
                  {item.hasKey
                    ? `key saved ${item.keyMasked ?? ""}${item.keyAddedAt ? ` · added ${item.keyAddedAt.slice(0, 10)}` : ""}${item.keySource === "environment" ? " · from server environment" : ""}`
                    : "no key saved"}{" "}
                  · {item.consented ? "consent granted" : "consent required"}
                </p>
              </div>
              <a
                href={item.keyHelpUrl}
                target="_blank"
                rel="noreferrer"
                className="text-xs text-primary underline-offset-4 hover:underline"
              >
                Get an API key ↗
              </a>
            </div>

            {!item.masterKeyConfigured ? (
              <p
                role="alert"
                className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm"
              >
                Server master key is not configured, so keys cannot be stored yet.
              </p>
            ) : null}

            <label className="flex flex-col gap-1 text-sm">
              <span className="font-medium">{item.hasKey ? "Replace API key" : "API key"}</span>
              <input
                type="password"
                autoComplete="off"
                value={state.apiKey}
                onChange={(event) => patchCard(item.slug, { apiKey: event.target.value })}
                placeholder={`Paste your ${item.displayName} API key`}
                className="rounded-md border border-border bg-background px-3 py-2 text-sm"
              />
            </label>

            <label className="flex items-start gap-3 text-sm">
              <input
                type="checkbox"
                className="mt-0.5 size-4"
                checked={state.consent || item.consented}
                disabled={item.consented}
                onChange={(event) => patchCard(item.slug, { consent: event.target.checked })}
              />
              <span>
                <span className="font-medium">
                  I consent to sending context to {item.displayName}
                </span>
                <span className="block text-xs text-muted-foreground">{item.consentNote}</span>
              </span>
            </label>

            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                disabled={
                  state.busy ||
                  state.apiKey.trim().length < 20 ||
                  !(state.consent || item.consented)
                }
                onClick={() => void act(item, "save")}
              >
                {state.busy ? "Working…" : "Save key & enable"}
              </Button>
              <Button
                type="button"
                variant="outline"
                disabled={state.busy || !item.hasKey}
                onClick={() => void act(item, "test")}
              >
                Test connection
              </Button>
              <Button
                type="button"
                variant="outline"
                disabled={state.busy || (!item.isEnabled && !item.hasKey)}
                onClick={() => void act(item, "toggle")}
              >
                {item.isEnabled ? "Disable" : "Enable"}
              </Button>
              {item.hasKey && item.keySource === "database" ? (
                <Button
                  type="button"
                  variant="outline"
                  disabled={state.busy}
                  onClick={() => void act(item, "delete")}
                >
                  Delete key
                </Button>
              ) : null}
            </div>

            {state.message ? (
              <p
                role="status"
                className={`rounded-md border px-3 py-2 text-sm ${
                  state.messageOk
                    ? "border-border bg-background"
                    : "border-destructive/40 bg-destructive/10"
                }`}
              >
                {state.message}
              </p>
            ) : null}
          </section>
        );
      })}
    </>
  );

  if (embedded) {
    return <div className="flex flex-col gap-4">{content}</div>;
  }

  return <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-8">{content}</main>;
}
