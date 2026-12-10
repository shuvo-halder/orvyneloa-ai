import { expect, test } from "@playwright/test";

test("home page renders the ModelNest foundation scaffold", async ({ page }) => {
  await page.goto("/");

  await expect(page.getByRole("heading", { name: "ModelNest" })).toBeVisible();
  await expect(page.getByText("All your AI models. One workspace.")).toBeVisible();
  await expect(page.getByRole("button", { name: /New chat/ })).toBeDisabled();
});
