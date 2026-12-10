import { expect, test } from "@playwright/test";

test("unauthenticated chat route redirects to login", async ({ page }) => {
  await page.goto("/c/mock-welcome");

  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole("heading", { name: "Sign in to ModelNest" })).toBeVisible();
});
