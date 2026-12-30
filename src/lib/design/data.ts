import { clockTime, longDate } from "../datetime";
import { skipsAuspicious } from "../events";
import type { PlaceholderData } from "./render-html";
import type { Design } from "./schema";

export const INTL_LOCALE: Record<Design["language"], string> = { en: "en-GB", si: "si-LK", ta: "ta-LK" };

type EventLike = { title: string; honorees: unknown; timezone: string; type?: string; ceremony?: string | null };
type FunctionLike = { startsAt: Date; auspiciousAt: Date | null; venueName: string | null; venueAddress: string | null };

/** Placeholder values from the event and its first function, formatted in the design's language. */
export function placeholderData(event: EventLike, fn: FunctionLike | undefined, language: Design["language"]): PlaceholderData {
  const locale = INTL_LOCALE[language];
  const names = Array.isArray(event.honorees) ? event.honorees.filter((n) => typeof n === "string") : [];
  return {
    hostNames: names.length ? names.join(" & ") : event.title,
    eventTitle: event.title,
    date: fn ? longDate(fn.startsAt, event.timezone, locale) : "",
    time: fn ? clockTime(fn.startsAt, event.timezone, locale) : "",
    nekath: fn?.auspiciousAt && !skipsAuspicious(event.type ?? "", event.ceremony) ? clockTime(fn.auspiciousAt, event.timezone, locale) : "",
    venue: fn?.venueName ?? "",
    address: fn?.venueAddress ?? "",
  };
}

// Sample events for templates made for other occasions than a wedding: an almsgiving card reads "In loving
// memory of Ananda Perera", not of a couple.
const SAMPLES = {
  BIRTHDAY: { name: "Senuli", startsAt: "2027-04-03T10:30:00Z", venueName: "Waters Edge, Battaramulla", venueAddress: "Ethul Kotte Road, Battaramulla" },
  ALMSGIVING: { name: "Ananda Perera", startsAt: "2027-04-17T13:00:00Z", venueName: "The family home, Nugegoda", venueAddress: "12 Temple Road, Nugegoda" },
  CORPORATE: { name: "Annual Awards Night", startsAt: "2027-05-07T13:30:00Z", venueName: "Cinnamon Grand, Colombo", venueAddress: "77 Galle Road, Colombo 03" },
} as const;

/**
 * Shown in the template gallery outside an event: a wedding, or, for a template that isn't offered to weddings,
 * a sample of the first occasion it is made for (`eventTypes` as stored on the Template).
 */
export const sampleData = (language: Design["language"], eventTypes: unknown = []) => {
  const types = Array.isArray(eventTypes) ? eventTypes : [];
  const other = types.includes("WEDDING") ? undefined : (Object.keys(SAMPLES) as (keyof typeof SAMPLES)[]).find((type) => types.includes(type));
  if (other) {
    const s = SAMPLES[other];
    return placeholderData(
      { title: s.name, honorees: [s.name], timezone: "Asia/Colombo", type: other },
      { startsAt: new Date(s.startsAt), auspiciousAt: null, venueName: s.venueName, venueAddress: s.venueAddress },
      language,
    );
  }
  return placeholderData(
    { title: "Amaya & Dinuk", honorees: ["Amaya", "Dinuk"], timezone: "Asia/Colombo" },
    {
      startsAt: new Date("2027-02-14T04:30:00Z"),
      auspiciousAt: new Date("2027-02-14T04:47:00Z"),
      venueName: "Cinnamon Grand, Colombo",
      venueAddress: "77 Galle Road, Colombo 03",
    },
    language,
  );
};
