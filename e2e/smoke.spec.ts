import { expect, test } from "@playwright/test";

test("landing page renders and links to login", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await page.getByRole("link", { name: "Get started" }).click();
  await expect(page).toHaveURL(/\/login/);
});

test("dashboard redirects signed-out users to login", async ({ page }) => {
  await page.goto("/dashboard/events");
  await expect(page).toHaveURL(/\/login\?callbackUrl=%2Fdashboard%2Fevents/);
});
