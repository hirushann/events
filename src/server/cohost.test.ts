import { beforeAll, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
import { cohostInviteKey, validCohostInvite } from "./cohost";

beforeAll(() => {
  process.env.AUTH_SECRET = "test-secret";
});

describe("co-host invite links", () => {
  const now = Date.UTC(2027, 0, 1);
  const DAY = 24 * 60 * 60 * 1000;
  const e1 = { id: "e1", inviteVersion: 0 };

  it("works for its own event until it expires", () => {
    const key = cohostInviteKey(e1, now);
    expect(validCohostInvite(e1, key, now + 6 * DAY)).toBe(true);
    expect(validCohostInvite(e1, key, now + 8 * DAY)).toBe(false);
  });

  it("is refused for another event, or when the expiry or signature is altered", () => {
    const key = cohostInviteKey(e1, now);
    const [exp, sig] = key.split(".");
    expect(validCohostInvite({ id: "e2", inviteVersion: 0 }, key, now)).toBe(false);
    expect(validCohostInvite(e1, `${(now + 365 * DAY).toString(36)}.${sig}`, now)).toBe(false);
    expect(validCohostInvite(e1, `${exp}.${"A".repeat(sig.length)}`, now)).toBe(false);
    expect(validCohostInvite({ ...e1, inviteVersion: 1 }, key, now)).toBe(false); // cancelled when a member was removed
    for (const bad of [undefined, "", "abc", 42, `${exp}.`]) expect(validCohostInvite(e1, bad, now)).toBe(false);
  });
});
