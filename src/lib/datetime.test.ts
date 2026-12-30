import { expect, it } from "vitest";
import { clockTime, daysUntil, utcToZoned, zoneOffsetMinutes, zonedToUtc, longDate } from "./datetime";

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

it("writes times the same 12-hour way everywhere: 2:46 PM", () => {
  const at = new Date("2027-02-14T09:16:00Z"); // 14:46 in Colombo
  expect(clockTime(at, "Asia/Colombo", "en-GB")).toBe("2:46 PM");
  expect(clockTime(new Date("2027-02-14T04:30:00Z"), "Asia/Colombo", "en-GB")).toBe("10:00 AM");
  expect(clockTime(at, "Asia/Colombo", "ta-LK")).toBe("2:46 PM");
  // Sinhala keeps its own words for am/pm, written out so every browser agrees with the server.
  expect(clockTime(at, "Asia/Colombo", "si-LK")).toBe("ප.ව. 2.46");
  expect(clockTime(new Date("2027-02-14T04:30:00Z"), "Asia/Colombo", "si-LK")).toBe("පෙ.ව. 10.00");
  expect(clockTime(new Date("2027-02-14T06:35:00Z"), "Asia/Colombo", "si")).toBe("ප.ව. 12.05");
  expect(clockTime(new Date("2027-02-13T18:35:00Z"), "Asia/Colombo", "si")).toBe("පෙ.ව. 12.05");
});

it("writes dates the way each language does, never with a time zone", () => {
  const at = new Date("2027-03-10T09:16:00Z"); // Wednesday afternoon in Colombo
  expect(longDate(at, "Asia/Colombo", "en-GB")).toMatch(/^Wednesday,? 10 March 2027$/);
  expect(longDate(at, "Asia/Colombo", "en-GB", false)).toBe("10 March 2027");
  expect(longDate(at, "Asia/Colombo", "si-LK")).toBe("2027 මාර්තු 10, බදාදා");
  expect(longDate(at, "Asia/Colombo", "si-LK", false)).toBe("2027 මාර්තු 10");
  expect(longDate(at, "Asia/Colombo", "ta-LK")).toMatch(/புதன்.*10.*மார்ச்.*2027/);
  for (const locale of ["en-GB", "si-LK", "ta-LK"]) expect(longDate(at, "Asia/Colombo", locale)).not.toMatch(/GMT|\+5|ග්‍රිමවේ/);
  // The day is the event's, not the server's: 20:00 UTC is already the 11th in Colombo.
  expect(longDate(new Date("2027-03-10T20:00:00Z"), "Asia/Colombo", "si-LK")).toBe("2027 මාර්තු 11, බ්‍රහස්පතින්දා");
});

it("knows how far a zone is from UTC, to tell guests abroad whose time it is", () => {
  expect(zoneOffsetMinutes(new Date("2027-02-14T09:16:00Z"), "Asia/Colombo")).toBe(330);
  expect(zoneOffsetMinutes(new Date("2027-07-01T12:00:00Z"), "Europe/London")).toBe(60);
});
