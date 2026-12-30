import { expect, test } from "@playwright/test";

test("landing page renders and links to sign-up", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await page.getByRole("link", { name: "Begin your invitation" }).first().click();
  await expect(page).toHaveURL(/\/register/);
});

test("dashboard redirects signed-out users to login", async ({ page }) => {
  await page.goto("/dashboard/events");
  await expect(page).toHaveURL(/\/login\?callbackUrl=%2Fdashboard%2Fevents/);
});

test("unknown events and languages get a real 404 status", async ({ request }) => {
  for (const path of ["/e/no-such-event-xyz", "/e/demo-wedding/xx", "/e/demo-wedding/si/extra"]) {
    const res = await request.get(path);
    expect(res.status(), path).toBe(404);
    expect(await res.text()).toContain("could not be found");
  }
});
