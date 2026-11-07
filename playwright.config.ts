import { loadEnvConfig } from "@next/env";
import { defineConfig, devices } from "@playwright/test";

// Same .env.local as the app (DATABASE_URL for the SQL fixtures in e2e/db.ts).
loadEnvConfig(process.cwd());

export default defineConfig({
  testDir: "e2e",
  // PLAYWRIGHT_BASE_URL runs against an already-running app (e.g. `next start -p 3002`); else `npm run dev` is started.
  use: {
    baseURL: process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:3000",
    // Sign-in, sign-up, RSVPs and open-link lookups are rate-limited per client IP (X-Forwarded-For). Locally every
    // request shares one IP, so give each run its own; otherwise re-running the suite within minutes hits the limits.
    extraHTTPHeaders: { "x-forwarded-for": `10.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}` },
  },
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] } },
    { name: "mobile", use: { ...devices["Pixel 7"] } },
  ],
  webServer: process.env.PLAYWRIGHT_BASE_URL
    ? undefined
    : { command: "npm run dev", url: "http://localhost:3000", reuseExistingServer: !process.env.CI },
});
