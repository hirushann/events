// Forms send wall-clock "YYYY-MM-DDTHH:mm" in the event's time zone; the DB stores UTC.

const parts = (date: Date, timeZone: string) =>
  Object.fromEntries(
    new Intl.DateTimeFormat("en-US", {
      timeZone,
      hourCycle: "h23",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    })
      .formatToParts(date)
      .map((p) => [p.type, Number(p.value)]),
  );

// Milliseconds the zone is ahead of UTC at `date`.
function offset(date: Date, timeZone: string) {
  const p = parts(date, timeZone);
  return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - (date.getTime() - date.getMilliseconds());
}

export function zonedToUtc(local: string, timeZone: string): Date {
  const wall = Date.parse(`${local}Z`);
  // Second pass corrects the guess when the offset differs across a DST change.
  const guess = wall - offset(new Date(wall), timeZone);
  return new Date(wall - offset(new Date(guess), timeZone));
}

export function utcToZoned(date: Date, timeZone: string): string {
  return new Date(date.getTime() + offset(date, timeZone)).toISOString().slice(0, 16);
}

/** Is this wall-clock value ("YYYY-MM-DDTHH:mm") on a day before today in the zone? Earlier today still counts as today. */
export const isPastDay = (local: string, timeZone: string, now = new Date()) => local.slice(0, 10) < utcToZoned(now, timeZone).slice(0, 10);

// Calendar days from `now` to `date` in the event's zone: 0 = today, negative = past.
export function daysUntil(date: Date, timeZone: string, now = new Date()): number {
  const day = (d: Date) => Date.parse(utcToZoned(d, timeZone).slice(0, 10));
  return Math.round((day(date) - day(now)) / 86_400_000);
}
