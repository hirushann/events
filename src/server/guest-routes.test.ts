import { beforeEach, describe, expect, it, vi } from "vitest";
import { parseGuestPath } from "@/lib/guest-page";

vi.mock("server-only", () => ({}));
const findFirst = vi.fn();
vi.mock("./db", () => ({ db: { event: { findFirst } } }));
const { guestRouteExists } = await import("./guest-routes");

describe("parseGuestPath", () => {
  it("splits guest page URLs and leaves other routes alone", () => {
    expect(parseGuestPath("/e/amaya-dinuk")).toEqual({ slug: "amaya-dinuk", lang: null });
    expect(parseGuestPath("/e/amaya-dinuk/si/")).toEqual({ slug: "amaya-dinuk", lang: "si" });
    expect(parseGuestPath("/e/amaya-dinuk/card/abc.jpg")).toBe("other");
    expect(parseGuestPath("/e/amaya-dinuk/calendar")).toBe("other");
    for (const bad of ["/e/", "/e/Bad_Slug", "/e/amaya-dinuk/si/extra", "/e/amaya-dinuk/sinhala"]) expect(parseGuestPath(bad)).toBe("invalid");
  });
});

describe("guestRouteExists", () => {
  beforeEach(() => vi.clearAllMocks());

  it("accepts live events in their extra languages and rejects the rest", async () => {
    findFirst.mockResolvedValue({ languages: ["en", "si"] });
    await expect(guestRouteExists("a-b", null, 0)).resolves.toBe(true);
    await expect(guestRouteExists("a-b", "si", 0)).resolves.toBe(true);
    await expect(guestRouteExists("a-b", "ta", 0)).resolves.toBe(false);
    expect(findFirst).toHaveBeenCalledTimes(1); // remembered
    expect(findFirst.mock.calls[0][0].where).toEqual({ slug: "a-b", deletedAt: null, status: { not: "ARCHIVED" } });
  });

  it("always re-checks unknown slugs (new events work at once) and expires known ones", async () => {
    findFirst.mockResolvedValueOnce(null).mockResolvedValueOnce({ languages: ["en"] });
    await expect(guestRouteExists("new-one", null, 0)).resolves.toBe(false);
    await expect(guestRouteExists("new-one", null, 1)).resolves.toBe(true);
    findFirst.mockResolvedValueOnce(null); // deleted later
    await expect(guestRouteExists("new-one", null, 61_000)).resolves.toBe(false);
  });
});
