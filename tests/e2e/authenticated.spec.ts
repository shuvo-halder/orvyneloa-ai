import { expect, test } from "@playwright/test";

/**
 * Authenticated-area E2E (issue #33).
 *
 * The mock workspace (`mock-*` conversations) is client-only
 * localStorage, but `/c/[conversationId]` sits behind a server-side
 * session check (`requireSessionUser`, issue #13) on top of the
 * proxy cookie-presence check. There is no database on the dev
 * machine, so a fully authenticated browser flow (real sign-in,
 * new-chat/streaming/edit/branching/export) cannot run here and is
 * NOT faked. This spec honestly verifies the available boundary:
 * the chat route requires a session and lands on /login. DB-backed
 * authenticated coverage lands with MN-P07-003 once a test database
 * exists.
 *
 * (A forged-cookie variant was tried and removed: under `next dev`
 * the server redirect aborts the original navigation
 * (ERR_ABORTED) before Playwright can observe it, making the test
 * unreliable on this machine rather than a product signal.)
 */
test("chat route requires a session and redirects to login", async ({ page }) => {
  await page.goto("/c/mock-welcome");

  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole("heading", { name: "Sign in to Orvyneloa" })).toBeVisible();
});
