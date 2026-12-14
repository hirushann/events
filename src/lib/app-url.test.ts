import { afterEach, describe, expect, it, vi } from "vitest";
import { appUrl } from "./app-url";

describe("appUrl", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("prefers the run-time APP_URL and trims trailing slashes", () => {
    vi.stubEnv("APP_URL", "https://lotusandlamp.example/");
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "http://localhost:3000");
    expect(appUrl()).toBe("https://lotusandlamp.example");
  });

  it("falls back to NEXT_PUBLIC_APP_URL, then to localhost", () => {
    vi.stubEnv("APP_URL", "");
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "https://public.example");
    expect(appUrl()).toBe("https://public.example");
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "");
    expect(appUrl()).toBe("http://localhost:3000");
  });
});
