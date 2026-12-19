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
  "modelnest.mock.v1",
  "modelnest.modelSelection",
  "modelnest-theme",
] as const;

export function clearBrowserMockData(): void {
  if (typeof window === "undefined") return;
  for (const key of BROWSER_MOCK_STORAGE_KEYS) {
    try {
      window.localStorage.removeItem(key);
    } catch {
      // Storage unavailable (private mode etc.) — nothing to clear.
    }
  }
}
