"use client";

import { useCallback, useEffect, useState } from "react";

interface UsageSummary {
  providerSlug: string | null;
  modelKey: string | null;
  requestCount: number;
  inputTokensReported: number;
  outputTokensReported: number;
  inputTokensEstimated: number;
  outputTokensEstimated: number;
  failedCount: number;
}

interface UsageRecent {
  id: string;
  providerSlug: string | null;
  modelKey: string | null;
  status: string;
  errorCategory: string | null;
  inputTokensReported: number | null;
  outputTokensReported: number | null;
  inputTokensEstimated: number | null;
  outputTokensEstimated: number | null;
  latencyMs: number | null;
  quotaMetadata: Record<string, unknown> | null;
  createdAt: string;
}

interface UsageResponse {
  window: { from: string; to: string };
  summary: UsageSummary[];
  recent: UsageRecent[];
}

const RANGES = [
  { label: "Last 7 days", days: 7 },
  { label: "Last 30 days", days: 30 },
  { label: "Last 90 days", days: 90 },
] as const;

/**
 * Usage overview (MN-P06-005). Reported and estimated tokens are
 * shown in separate columns; quota is displayed only when a provider
 * actually reported metadata — otherwise "not reported".
 */
export default function UsageSettingsPage() {
  const [data, setData] = useState<UsageResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [rangeDays, setRangeDays] = useState<number>(30);
  const [status, setStatus] = useState<string>("");

  const load = useCallback(async () => {
    try {
      const params = new URLSearchParams();
      const from = new Date(Date.now() - rangeDays * 24 * 60 * 60 * 1000).toISOString();
      params.set("from", from);
      if (status) params.set("status", status);
      const response = await fetch(`/api/usage?${params.toString()}`);
      if (!response.ok) throw new Error("unavailable");
      const payload = (await response.json()) as UsageResponse;
      setData(payload);
      setError(null);
    } catch {
      setError("Usage data is unavailable. A running database is required (see docs/PROGRESS.md).");
    }
  }, [rangeDays, status]);

  useEffect(() => {
    // Mount/filter-triggered fetch (external sync); updates land after await.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  return (
    <main className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Usage</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Evidence only: provider-reported tokens and local estimates are always shown separately.
          Quota balances are never invented.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <label className="flex items-center gap-2 text-sm">
          Range
          <select
            value={rangeDays}
            onChange={(event) => setRangeDays(Number(event.target.value))}
            className="h-9 rounded-md border border-input bg-background px-2 text-sm"
          >
            {RANGES.map((range) => (
              <option key={range.days} value={range.days}>
                {range.label}
              </option>
            ))}
          </select>
        </label>
        <label className="flex items-center gap-2 text-sm">
          Status
          <select
            value={status}
            onChange={(event) => setStatus(event.target.value)}
            className="h-9 rounded-md border border-input bg-background px-2 text-sm"
          >
            <option value="">All</option>
            <option value="success">Success</option>
            <option value="failed">Failed</option>
            <option value="cancelled">Cancelled</option>
            <option value="interrupted">Interrupted</option>
          </select>
        </label>
      </div>

      {error ? (
        <p
          role="alert"
          className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm"
        >
          {error}
        </p>
      ) : null}

      {data === null && !error ? (
        <p className="text-sm text-muted-foreground">Loading usage…</p>
      ) : null}

      {data && data.summary.length === 0 ? (
        <p className="text-sm text-muted-foreground">No usage recorded in this window.</p>
      ) : null}

      {data && data.summary.length > 0 ? (
        <section aria-labelledby="summary-heading" className="overflow-x-auto">
          <h2 id="summary-heading" className="sr-only">
            Usage summary by provider and model
          </h2>
          <table className="w-full min-w-[42rem] border-collapse text-sm">
            <thead>
              <tr className="border-b border-border text-left text-xs text-muted-foreground">
                <th className="px-2 py-2 font-medium">Provider · model</th>
                <th className="px-2 py-2 font-medium">Requests</th>
                <th className="px-2 py-2 font-medium">Reported in/out</th>
                <th className="px-2 py-2 font-medium">Estimated in/out</th>
                <th className="px-2 py-2 font-medium">Failed</th>
              </tr>
            </thead>
            <tbody>
              {data.summary.map((row) => (
                <tr key={`${row.providerSlug}-${row.modelKey}`} className="border-b border-border">
                  <td className="px-2 py-2">
                    {row.providerSlug ?? "?"} · {row.modelKey ?? "?"}
                  </td>
                  <td className="px-2 py-2">{row.requestCount}</td>
                  <td className="px-2 py-2">
                    {row.inputTokensReported} / {row.outputTokensReported}
                  </td>
                  <td className="px-2 py-2">
                    {row.inputTokensEstimated} / {row.outputTokensEstimated}
                  </td>
                  <td className="px-2 py-2">{row.failedCount}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      ) : null}

      {data && data.recent.length > 0 ? (
        <section aria-labelledby="recent-heading" className="flex flex-col gap-2">
          <h2 id="recent-heading" className="text-base font-medium">
            Recent requests
          </h2>
          <ul className="flex flex-col gap-2">
            {data.recent.map((row) => (
              <li
                key={row.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-card px-3 py-2 text-sm"
              >
                <span>
                  <span className="font-medium">{row.status}</span>{" "}
                  <span className="text-muted-foreground">
                    {row.providerSlug ?? "?"} · {row.modelKey ?? "?"} ·{" "}
                    {new Date(row.createdAt).toLocaleString()}
                  </span>
                  {row.errorCategory ? (
                    <span className="text-destructive"> · {row.errorCategory}</span>
                  ) : null}
                </span>
                <span className="text-xs text-muted-foreground">
                  reported in/out {row.inputTokensReported ?? "—"}/{row.outputTokensReported ?? "—"}{" "}
                  · estimated in/out {row.inputTokensEstimated ?? "—"}/
                  {row.outputTokensEstimated ?? "—"}
                  {row.latencyMs !== null ? ` · ${row.latencyMs}ms` : ""} · quota:{" "}
                  {row.quotaMetadata ? JSON.stringify(row.quotaMetadata) : "not reported"}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </main>
  );
}
