"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

import { Button } from "@/components/ui/button";
import { clearBrowserMockData } from "@/lib/chat/clear-browser-data";
import { isDeleteConfirmation } from "@/lib/validation/data";

/**
 * Data & privacy settings (MN-P06-006).
 * Export: full owner-data JSON download (whitelisted fields).
 * Deletion: irreversible, requires typing DELETE exactly.
 */
export default function DataSettingsPage() {
  const router = useRouter();
  const [confirmation, setConfirmation] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function handleExportAll() {
    setError(null);
    try {
      const response = await fetch("/api/data/export?confirm=account-export");
      if (!response.ok) throw new Error("export failed");
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `orvyneloa-data-export-${new Date().toISOString().slice(0, 10)}.json`;
      anchor.click();
      URL.revokeObjectURL(url);
    } catch {
      setError("Export failed. A running database is required.");
    }
  }

  async function handleDelete() {
    if (!isDeleteConfirmation(confirmation)) return;
    setBusy(true);
    setError(null);
    try {
      const response = await fetch("/api/data/delete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirmation, password }),
      });
      if (!response.ok) {
        let message = "Deletion failed.";
        try {
          const data = (await response.json()) as { error?: { message?: string } };
          if (data?.error?.message) message = data.error.message;
        } catch {
          // Generic fallback.
        }
        throw new Error(message);
      }
      // Issue #30: account is gone — also clear this browser's
      // mock/dev-preview data so deleted mock chats stay deleted.
      clearBrowserMockData();
      router.push("/login");
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Deletion failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Data &amp; privacy</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Export everything stored about your account, or delete it permanently.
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

      <section
        aria-labelledby="export-heading"
        className="flex flex-col gap-3 rounded-lg border border-border bg-card p-4"
      >
        <h2 id="export-heading" className="text-base font-medium">
          Export your data
        </h2>
        <p className="text-sm text-muted-foreground">
          One JSON file with your account profile (no password hashes), settings, all conversations
          with their complete message trees, summaries, provider consents, and usage records.
          Per-conversation Markdown/JSON exports are available from each chat.
        </p>
        <div>
          <Button type="button" onClick={() => void handleExportAll()}>
            Download full export (JSON)
          </Button>
        </div>
      </section>

      <section
        aria-labelledby="delete-heading"
        className="flex flex-col gap-3 rounded-lg border border-destructive/40 bg-destructive/5 p-4"
      >
        <h2 id="delete-heading" className="text-base font-medium text-destructive">
          Delete everything (irreversible)
        </h2>
        <p className="text-sm text-muted-foreground">
          Deletes your account, sessions, conversations, messages, settings, consents, summaries,
          and usage logs. This cannot be undone — export first if you may need the data.
          Provider/model catalog entries are kept.
        </p>
        <label htmlFor="delete-confirmation" className="flex flex-col gap-2 text-sm font-medium">
          Type DELETE to confirm
          <input
            id="delete-confirmation"
            value={confirmation}
            onChange={(event) => setConfirmation(event.target.value)}
            autoComplete="off"
            placeholder="DELETE"
            className="h-10 w-full max-w-xs rounded-md border border-input bg-background px-2 text-sm font-normal"
          />
        </label>
        <label htmlFor="delete-password" className="flex flex-col gap-2 text-sm font-medium">
          Re-enter your password
          <input
            id="delete-password"
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            autoComplete="current-password"
            className="h-10 w-full max-w-xs rounded-md border border-input bg-background px-2 text-sm font-normal"
          />
        </label>
        <div>
          <Button
            type="button"
            variant="destructive"
            disabled={!isDeleteConfirmation(confirmation) || !password || busy}
            onClick={() => void handleDelete()}
          >
            {busy ? "Deleting…" : "Delete all my data"}
          </Button>
        </div>
      </section>
    </main>
  );
}
