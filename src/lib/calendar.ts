// Add-to-calendar: an .ics file (Apple/Outlook/Android) and Google Calendar links.

export type CalendarItem = { id: string; name: string; startsAt: Date; endsAt: Date | null; location: string };

const DEFAULT_HOURS = 3; // when the host gave no end time
const end = (i: CalendarItem) => i.endsAt ?? new Date(i.startsAt.getTime() + DEFAULT_HOURS * 3_600_000);
const stamp = (d: Date) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
const esc = (s: string) => s.replace(/[\\;,]/g, (c) => `\\${c}`).replace(/\r?\n/g, "\\n");

const bytes = new TextEncoder();
// RFC 5545: lines over 75 octets continue on the next line after a space. Split on code points, never mid-character.
function fold(line: string): string {
  const out: string[] = [];
  let cur = "";
  for (const ch of line) {
    if (bytes.encode(cur + ch).length > (out.length ? 74 : 75)) {
      out.push(cur);
      cur = "";
    }
    cur += ch;
  }
  return [...out, cur].join("\r\n ");
}

export function toIcs(title: string, items: CalendarItem[], url: string, now = new Date()): string {
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//event-platform//RSVP//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    ...items.flatMap((i) => [
      "BEGIN:VEVENT",
      `UID:${i.id}@event-platform`,
      `DTSTAMP:${stamp(now)}`,
      `DTSTART:${stamp(i.startsAt)}`,
      `DTEND:${stamp(end(i))}`,
      `SUMMARY:${esc(`${title} – ${i.name}`)}`,
      ...(i.location ? [`LOCATION:${esc(i.location)}`] : []),
      `DESCRIPTION:${esc(url)}`,
      `URL:${url}`,
      "END:VEVENT",
    ]),
    "END:VCALENDAR",
  ];
  return lines.map(fold).join("\r\n") + "\r\n";
}

export const googleCalendarUrl = (title: string, i: CalendarItem, url: string) =>
  `https://calendar.google.com/calendar/render?${new URLSearchParams({
    action: "TEMPLATE",
    text: `${title} – ${i.name}`,
    dates: `${stamp(i.startsAt)}/${stamp(end(i))}`,
    location: i.location,
    details: url,
  })}`;
