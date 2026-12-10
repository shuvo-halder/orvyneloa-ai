import { expect, test } from "@playwright/test";

test("unauthenticated root request redirects to login", async ({ page }) => {
  await page.goto("/");

  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole("heading", { name: "Sign in to ModelNest" })).toBeVisible();
});
