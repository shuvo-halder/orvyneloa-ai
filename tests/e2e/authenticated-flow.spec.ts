import { expect, test, type Page } from "@playwright/test";

/**
 * Authenticated E2E flows (issue #33, MN-P07-003).
 *
 * These specs exercise the real DB-backed workspace (login, new chat,
 * mock-provider streaming, persistence across reload, edit/regenerate
 * branching, export, settings). They require a migrated PostgreSQL
 * database with a provisioned administrator, so they are gated: set
 * E2E_ADMIN_EMAIL / E2E_ADMIN_PASSWORD (matching the provisioned
 * admin) and run the dev server against that database
 * (DATABASE_URL + BETTER_AUTH_SECRET in the environment). Without the
 * gate variables every test skips cleanly with the reason below —
 * a skip is not a pass. Execution against a live DB is tracked by
 * issue #33 and waits on the live-DB gate (issue #40).
 * See docs/TESTING.md ("Authenticated E2E") for exact run steps.
 */
const adminEmail = process.env.E2E_ADMIN_EMAIL ?? "";
const adminPassword = process.env.E2E_ADMIN_PASSWORD ?? "";
const gated = !adminEmail || !adminPassword;

test.describe.configure({ mode: "serial" });

test.beforeEach(() => {
  test.skip(
    gated,
    "Authenticated E2E gated: set E2E_ADMIN_EMAIL/E2E_ADMIN_PASSWORD and run against a migrated test DB (issue #33, gate #40)",
  );
});

async function signIn(page: Page): Promise<void> {
  await page.goto("/login");
  await page.getByLabel("Email").fill(adminEmail);
  await page.getByLabel("Password").fill(adminPassword);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(
    page.getByRole("heading", { name: "All your AI models. One workspace." }),
  ).toBeVisible();
}

async function startChatWithPrompt(page: Page, prompt: string): Promise<void> {
  await page.getByRole("button", { name: "New chat" }).first().click();
  await expect(page).toHaveURL(/\/c\/.+/);
  const composer = page.getByPlaceholder("Message Orvyneloa…");
  await expect(composer).toBeVisible();
  await composer.fill(prompt);
  await page.getByRole("button", { name: "Send message" }).click();
  await expect(page.getByText(prompt)).toBeVisible();
  // Deterministic mock provider reply (no external provider contacted).
  await expect(page.getByText(/Mock response from mock-/)).toBeVisible({
    timeout: 30_000,
  });
}

test("sign-in, new chat, mock streaming, and persistence across reload", async ({
  page,
}) => {
  const prompt = `E2E persistence check ${Date.now()}`;
  await signIn(page);
  await startChatWithPrompt(page, prompt);

  await page.reload();
  await expect(page.getByText(prompt)).toBeVisible();
  await expect(page.getByText(/Mock response from mock-/)).toBeVisible();
});

test("edit creates a branch and regenerate adds a sibling response", async ({
  page,
}) => {
  const prompt = `E2E branch check ${Date.now()}`;
  await signIn(page);
  await startChatWithPrompt(page, prompt);

  await page.getByRole("button", { name: "Edit message" }).first().click();
  const editor = page.getByLabel(/Edit message/);
  await editor.fill(`${prompt} (edited)`);
  await page.getByRole("button", { name: "Save and resend" }).click();
  await expect(page.getByText(`${prompt} (edited)`)).toBeVisible();
  await expect(page.getByText(/Mock response from mock-/).last()).toBeVisible({
    timeout: 30_000,
  });

  await page
    .getByRole("button", { name: "Regenerate response" })
    .last()
    .click();
  await expect(
    page.getByRole("button", { name: "Previous response branch" }).last(),
  ).toBeVisible({ timeout: 30_000 });
});

test("export markdown downloads the conversation", async ({ page }) => {
  const prompt = `E2E export check ${Date.now()}`;
  await signIn(page);
  await startChatWithPrompt(page, prompt);

  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export Markdown" }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toMatch(/\.md$/);
});

test("settings pages render for the signed-in admin", async ({ page }) => {
  await signIn(page);
  await page.goto("/settings/general");
  await expect(
    page.getByRole("heading", { name: "General settings" }),
  ).toBeVisible();
  await page.goto("/settings/providers");
  await expect(page).toHaveURL(/\/settings\/providers$/);
  await page.goto("/settings/usage");
  await expect(page).toHaveURL(/\/settings\/usage$/);
});
