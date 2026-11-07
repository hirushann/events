import { expect, it } from "vitest";
import { daysUntil, utcToZoned, zonedToUtc } from "./datetime";

it("converts wall-clock time in a zone to UTC and back", () => {
  expect(zonedToUtc("2026-12-05T09:30", "Asia/Colombo").toISOString()).toBe("2026-12-05T04:00:00.000Z");
  expect(utcToZoned(new Date("2026-12-05T04:00:00Z"), "Asia/Colombo")).toBe("2026-12-05T09:30");
});

it("handles daylight saving zones (diaspora events)", () => {
  expect(zonedToUtc("2026-07-01T18:00", "Europe/London").toISOString()).toBe("2026-07-01T17:00:00.000Z");
  expect(zonedToUtc("2026-12-01T18:00", "Europe/London").toISOString()).toBe("2026-12-01T18:00:00.000Z");
  expect(zonedToUtc("2026-03-08T12:00", "America/Toronto").toISOString()).toBe("2026-03-08T16:00:00.000Z");
  expect(utcToZoned(new Date("2026-07-01T17:00:00Z"), "Europe/London")).toBe("2026-07-01T18:00");
});

it("counts calendar days in the event's zone", () => {
  const now = new Date("2026-11-07T20:00:00Z"); // already Nov 8, 01:30 in Colombo
  expect(daysUntil(new Date("2026-11-08T04:00:00Z"), "Asia/Colombo", now)).toBe(0);
  expect(daysUntil(new Date("2026-11-10T04:00:00Z"), "Asia/Colombo", now)).toBe(2);
  expect(daysUntil(new Date("2026-11-01T04:00:00Z"), "Asia/Colombo", now)).toBe(-7);
});
