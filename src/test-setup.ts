import { vi } from "vitest";
import { PLAN_INFO } from "@/lib/plans";

// Every unit test sees the default settings (the plans in code, sign-ups open) unless it mocks this module itself:
// the real reader uses Next's cache, which only exists inside a running app.
vi.mock("@/server/settings", () => ({
  SETTINGS_TAG: "settings",
  getSettings: async () => ({ plans: PLAN_INFO, support: null, signupsOpen: true }),
  planInfo: async () => PLAN_INFO,
  support: async () => ({ whatsapp: null, email: null }),
}));

// Caught errors are kept for the admin's log; in a unit test that is only noise (and a database call).
vi.mock("@/server/error-log", () => ({ recordError: vi.fn(async () => {}), reportError: vi.fn(async () => {}) }));

// Every plan has every feature by default, so tests of a feature's actions don't each need a plan on their event.
// A test of the gate itself mocks this module (see seating/actions.test.ts).
vi.mock("@/server/features", () => ({ eventHas: vi.fn(async () => true) }));
