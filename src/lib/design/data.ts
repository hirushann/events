import { clockTime } from "../datetime";
import { skipsAuspicious } from "../events";
import type { PlaceholderData } from "./render-html";
import type { Design } from "./schema";

export const INTL_LOCALE: Record<Design["language"], string> = { en: "en-GB", si: "si-LK", ta: "ta-LK" };

type EventLike = { title: string; honorees: unknown; timezone: string; type?: string; ceremony?: string | null };
type FunctionLike = { startsAt: Date; auspiciousAt: Date | null; venueName: string | null; venueAddress: string | null };

/** Placeholder values from the event and its first function, formatted in the design's language. */
export function placeholderData(event: EventLike, fn: FunctionLike | undefined, language: Design["language"]): PlaceholderData {
  const locale = INTL_LOCALE[language];
  const format = (d: Date, opts: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(locale, { ...opts, timeZone: event.timezone }).format(d);
  const names = Array.isArray(event.honorees) ? event.honorees.filter((n) => typeof n === "string") : [];
  return {
    hostNames: names.length ? names.join(" & ") : event.title,
    eventTitle: event.title,
    date: fn ? format(fn.startsAt, { dateStyle: "full" }) : "",
    time: fn ? clockTime(fn.startsAt, event.timezone, locale) : "",
    nekath: fn?.auspiciousAt && !skipsAuspicious(event.type ?? "", event.ceremony) ? clockTime(fn.auspiciousAt, event.timezone, locale) : "",
    venue: fn?.venueName ?? "",
    address: fn?.venueAddress ?? "",
  };
}

// Shown in the template gallery outside an event.
export const sampleData = (language: Design["language"]) =>
  placeholderData(
    { title: "Amaya & Dinuk", honorees: ["Amaya", "Dinuk"], timezone: "Asia/Colombo" },
    {
      startsAt: new Date("2027-02-14T04:30:00Z"),
      auspiciousAt: new Date("2027-02-14T04:47:00Z"),
      venueName: "Cinnamon Grand, Colombo",
      venueAddress: "77 Galle Road, Colombo 03",
    },
    language,
  );
