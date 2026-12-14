// Guest page (/e/[slug]) settings stored in Event.page. Shared by the host editor and the guest page.
import { z } from "zod";

export const SECTION_KEYS = ["welcome", "schedule", "venue", "dressCode", "faq", "contact"] as const;
export type SectionKey = (typeof SECTION_KEYS)[number];

const text = (max: number) => z.string().trim().max(max, "tooLong");

export const guestPageSchema = z.object({
  sections: z
    .array(z.object({ key: z.enum(SECTION_KEYS), visible: z.boolean(), title: text(80) }))
    .refine((s) => s.length === SECTION_KEYS.length && new Set(s.map((x) => x.key)).size === s.length, "invalid"),
  welcome: text(2000),
  dressCode: text(1000),
  faq: z.array(z.object({ q: text(200).min(1, "required"), a: text(2000).min(1, "required") })).max(20),
  contact: z.object({
    name: text(100),
    phone: z.union([z.literal(""), z.string().trim().regex(/^\+?[0-9 ()-]{6,20}$/, "invalidPhone")]),
    whatsapp: z.boolean(),
    email: z.union([z.literal(""), z.email("invalidEmail")]),
  }),
  // Uploaded to R2 (https), or a prototype-mode local upload. Plays after the guest opens the envelope.
  musicUrl: z.union([
    z.literal(""),
    z.url({ protocol: /^https$/ }).max(2000),
    z.string().regex(/^\/uploads\/events\/[A-Za-z0-9_-]{1,40}\/media\/[0-9a-f-]{36}\.(mp3|m4a)$/),
  ]),
});

export type GuestPage = z.output<typeof guestPageSchema>;

export const DEFAULT_GUEST_PAGE: GuestPage = {
  sections: SECTION_KEYS.map((key) => ({ key, visible: true, title: "" })),
  welcome: "",
  dressCode: "",
  faq: [],
  contact: { name: "", phone: "", whatsapp: true, email: "" },
  musicUrl: "",
};

/** Event.page from the DB, falling back to defaults (null, old or invalid JSON never breaks the guest page). */
export function readGuestPage(json: unknown): GuestPage {
  const parsed = guestPageSchema.safeParse(json);
  return parsed.success ? parsed.data : DEFAULT_GUEST_PAGE;
}

/**
 * Any way a Sri Lankan number gets typed or imported -> international digits for wa.me and SMS ("94771234567"):
 * "077 123 4567", "+94 77…", "+94 (0)77…", "0094 77…", and "771234567" (Excel stores 077… as a number and
 * drops the 0). Numbers with another country code pass through as digits.
 */
export function whatsappNumber(phone: string): string {
  let digits = phone.replace(/\D/g, "");
  if (digits.startsWith("00")) digits = digits.slice(2); // international call prefix
  if (digits.startsWith("940") && digits.length === 12) return `94${digits.slice(3)}`; // +94 (0)77…
  if (digits.startsWith("0") && digits.length === 10) return `94${digits.slice(1)}`;
  if (digits.length === 9 && !digits.startsWith("0")) return `94${digits}`; // local number that lost its 0
  return digits;
}

/**
 * Guest language from the optional URL segment: /e/slug → the event's first language, /e/slug/si → si.
 * Null (→ 404) for languages the event doesn't offer or extra segments.
 */
export function guestLocale<L extends string>(segment: string[] | undefined, languages: readonly L[]): L | null {
  if (!segment?.length) return languages[0] ?? null;
  return segment.length === 1 && languages.includes(segment[0] as L) ? (segment[0] as L) : null;
}

/** Path of the guest page in a language; the default language has no segment. */
export function guestPath(slug: string, locale: string, languages: readonly string[]): string {
  return locale === languages[0] ? `/e/${slug}` : `/e/${slug}/${locale}`;
}

/** A function's names in the event's other languages, as stored in Function.translations. Unknown shapes read as none. */
export function readFunctionNames(value: unknown): Partial<Record<"si" | "ta", string>> {
  const names: Partial<Record<"si" | "ta", string>> = {};
  if (!value || typeof value !== "object") return names;
  for (const lang of ["si", "ta"] as const) {
    const name = (value as Record<string, { name?: unknown } | undefined>)[lang]?.name;
    if (typeof name === "string" && name.trim()) names[lang] = name.trim();
  }
  return names;
}

/** The name a guest reads: the host's translation for their language when there is one, else the name as entered. */
export const functionName = (fn: { name: string; names?: Partial<Record<string, string>> }, locale: string) => fn.names?.[locale] || fn.name;

/** Event.cardByLanguage: which design is the card for a language's guest page. */
export function readCardByLanguage(value: unknown): Partial<Record<"si" | "ta" | "en", string>> {
  const out: Partial<Record<"si" | "ta" | "en", string>> = {};
  if (!value || typeof value !== "object") return out;
  for (const lang of ["en", "si", "ta"] as const) {
    const id = (value as Record<string, unknown>)[lang];
    if (typeof id === "string" && id) out[lang] = id;
  }
  return out;
}

/** Template keys: English is the bare key, its Sinhala and Tamil versions end in -si / -ta. */
export const siblingTemplateKey = (key: string, lang: "en" | "si" | "ta") => {
  const base = key.replace(/-(si|ta)$/, "");
  return lang === "en" ? base : `${base}-${lang}`;
};

/** What guests look for that the host has not filled in yet (asked before publishing). */
export function missingGuestInfo(page: GuestPage, functions: { dressCode: string | null }[]): ("welcome" | "dressCode" | "contact")[] {
  return [
    !page.welcome && ("welcome" as const),
    !page.dressCode && !functions.some((f) => f.dressCode) && ("dressCode" as const),
    !page.contact.phone && !page.contact.email && ("contact" as const),
  ].filter((x) => x !== false);
}

/** Personal links show only the functions the household is invited to; the public link shows all. */
export function visibleFunctions<F extends { id: string }>(
  functions: F[],
  household: { invitations: { functionId: string }[] } | null,
): F[] {
  if (!household) return functions;
  const invited = new Set(household.invitations.map((i) => i.functionId));
  return functions.filter((f) => invited.has(f.id));
}

/**
 * What a /e/... URL asks for, for the 404 check in src/proxy.ts: a guest page (slug + optional language), another
 * route under /e/<slug>/ (card image, calendar file: "other"), or a path that can't be a guest page ("invalid").
 */
export function parseGuestPath(pathname: string): { slug: string; lang: string | null } | "other" | "invalid" {
  const parts = pathname.replace(/\/+$/, "").split("/").slice(2); // drop "" and "e"
  const [slug, lang, ...rest] = parts;
  if (!slug || !/^[a-z0-9-]{1,100}$/.test(slug)) return "invalid";
  if (lang === "card" || lang === "calendar") return "other";
  if (rest.length || (lang !== undefined && !/^[a-z]{2}$/.test(lang))) return "invalid";
  return { slug, lang: lang ?? null };
}
