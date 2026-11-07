import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "e2e",
  // PLAYWRIGHT_BASE_URL runs against an already-running app (e.g. `next start -p 3002`); else `npm run dev` is started.
  use: { baseURL: process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:3000" },
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] } },
    { name: "mobile", use: { ...devices["Pixel 7"] } },
  ],
  webServer: process.env.PLAYWRIGHT_BASE_URL
    ? undefined
    : { command: "npm run dev", url: "http://localhost:3000", reuseExistingServer: !process.env.CI },
});
