/**
 * Clear browser-local dev-preview/mock keys (issue #30).
 *
 * The Phase 03 localStorage mock store, the persisted model
 * selection, and the device-local theme preference are per-browser
 * dev artifacts. Account deletion and sign-out must clear them so
 * "deleted" mock chats do not reappear after re-login on the same
 * browser. Safe to call in any environment (no-op without window).
 */
export const BROWSER_MOCK_STORAGE_KEYS = [
  "orvyneloa.mock.v1",
  "orvyneloa.modelSelection",
  "orvyneloa-theme",
] as const;

/** Issue #60: same-tab signal so the mounted mock-store singleton resets. */
export const CLEAR_MOCK_DATA_EVENT = "orvyneloa:clear-mock-data";

export function clearBrowserMockData(): void {
  if (typeof window === "undefined") return;
  for (const key of BROWSER_MOCK_STORAGE_KEYS) {
    try {
      window.localStorage.removeItem(key);
    } catch {
      // Storage unavailable (private mode etc.) — nothing to clear.
    }
  }
  // Storage events do not fire in the originating tab, so notify
  // the in-memory mock store explicitly (issue #60).
  try {
    window.dispatchEvent(new Event(CLEAR_MOCK_DATA_EVENT));
  } catch {
    // Non-fatal.
  }
}
