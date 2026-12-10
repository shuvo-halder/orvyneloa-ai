"use client";

import { useCallback, useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { getPricingBadge } from "@/lib/ai/router/pricing-status";

interface ModelItem {
  id: string;
  providerSlug: string;
  providerDisplayName: string;
  modelKey: string;
  displayName: string;
  contextWindow: number;
  maxOutputTokens: number | null;
  capabilities: string[];
  eligible: boolean;
  reasons: string[];
  pricingStatus: "verified_free" | "verified_paid" | "unknown";
  pricingVerifiedAt: string | null;
  pricingSourceUrl: string | null;
  inputPricePerMillion: string | null;
  outputPricePerMillion: string | null;
  freeEligible: boolean;
  isEnabled: boolean;
}

/**
 * Model management (MN-P06-003). Unknown/stale pricing is shown as
 * ineligible in free-only mode; marking a model verified-free
 * requires an https pricing source and a verification date (enforced
 * server-side too). Endpoints/credentials are never editable here.
 */
export default function ModelsSettingsPage() {
  const [models, setModels] = useState<ModelItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [verifyDraft, setVerifyDraft] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    try {
      const response = await fetch("/api/models");
      if (!response.ok) throw new Error("unavailable");
      const data = (await response.json()) as { items: ModelItem[] };
      setModels(data.items);
      setError(null);
    } catch {
      setError("Model catalog unavailable. A running database is required (see docs/PROGRESS.md).");
    }
  }, []);

  useEffect(() => {
    // Mount-time catalog fetch (external sync); updates land after await.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  async function patchModel(id: string, patch: Record<string, unknown>) {
    setBusyId(id);
    setError(null);
    try {
      const response = await fetch(`/api/models/${encodeURIComponent(id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      if (!response.ok) {
        let message = "Could not update model.";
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
      setError(caught instanceof Error ? caught.message : "Could not update model.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <main className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Models</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Unknown or stale pricing is never treated as free. Free-only eligibility is re-evaluated
          on every request.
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

      {models === null && !error ? (
        <p className="text-sm text-muted-foreground">Loading models…</p>
      ) : null}

      <div className="flex flex-col gap-3">
        {models?.map((model) => {
          const badge = getPricingBadge(model);
          const draft = verifyDraft[model.id] ?? "";
          return (
            <article
              key={model.id}
              className="flex flex-col gap-3 rounded-lg border border-border bg-card px-4 py-3"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-sm font-medium">
                    {model.displayName}{" "}
                    <span className="text-muted-foreground">
                      · {model.providerDisplayName} · {model.modelKey}
                    </span>
                  </p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    Context {model.contextWindow.toLocaleString()}
                    {model.maxOutputTokens
                      ? ` · max output ${model.maxOutputTokens.toLocaleString()}`
                      : ""}
                    {" · "}
                    {model.capabilities.join(", ") || "no capabilities recorded"}
                  </p>
                  <p className="mt-1 text-xs">
                    <span
                      className={
                        badge.tone === "verified-free"
                          ? "font-medium text-emerald-600 dark:text-emerald-400"
                          : "font-medium text-destructive"
                      }
                    >
                      {badge.label}
                    </span>
                    {model.pricingSourceUrl ? (
                      <>
                        {" · "}
                        <a
                          href={model.pricingSourceUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-primary underline-offset-4 hover:underline"
                        >
                          pricing source
                        </a>
                      </>
                    ) : null}
                    {model.eligible ? "" : ` · unavailable (${model.reasons.join(", ")})`}
                  </p>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  disabled={busyId === model.id}
                  onClick={() => void patchModel(model.id, { isEnabled: !model.isEnabled })}
                >
                  {model.isEnabled ? "Disable" : "Enable"}
                </Button>
              </div>

              <form
                className="flex flex-wrap items-end gap-2"
                onSubmit={(event) => {
                  event.preventDefault();
                  const source = draft.trim();
                  if (!source) {
                    setError("A pricing source URL is required to verify a free model.");
                    return;
                  }
                  void patchModel(model.id, {
                    pricingStatus: "verified_free",
                    freeEligible: true,
                    inputPricePerMillion: "0",
                    outputPricePerMillion: "0",
                    pricingSourceUrl: source,
                    pricingVerifiedAt: new Date().toISOString(),
                  });
                }}
              >
                <label className="flex min-w-56 flex-1 flex-col gap-1 text-xs font-medium">
                  Pricing source URL (https)
                  <input
                    type="url"
                    required
                    placeholder="https://provider.example/pricing"
                    value={draft}
                    onChange={(event) =>
                      setVerifyDraft((current) => ({
                        ...current,
                        [model.id]: event.target.value,
                      }))
                    }
                    className="h-9 rounded-md border border-input bg-background px-2 text-sm font-normal"
                  />
                </label>
                <Button type="submit" disabled={busyId === model.id}>
                  Mark verified free (today)
                </Button>
              </form>
            </article>
          );
        })}
      </div>
    </main>
  );
}
