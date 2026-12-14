// Zod schemas shared by the event forms (client) and Server Actions (server).
// Error messages are keys under `errors.*` in the message files.
import { z } from "zod";
import { EventType } from "@/generated/prisma/enums";
import { locales } from "@/i18n/config";

export const DEFAULT_TIMEZONE = "Asia/Colombo";

// Event types whose invitation names two people.
/** A church, Nikah or registry wedding has no auspicious time: its card never carries that line. Unknown ceremony: keep it. */
export const skipsAuspicious = (type: string, ceremony: string | null | undefined) =>
  CEREMONY_TYPES.includes(type) && !!ceremony && auspiciousKind(type, ceremony as Ceremony) === null;

export const COUPLE_TYPES: string[] = [EventType.WEDDING, EventType.ENGAGEMENT, EventType.HOMECOMING];

/**
 * How a wedding or engagement is solemnised. Sri Lankan weddings aren't all Poruwa ceremonies: the style
 * picks the first function's suggested name, whether the wizard asks for an auspicious time (nekath for a
 * Poruwa, muhurtham for a Hindu wedding; never for a church, Nikah or registry wedding) and what guests see it called.
 */
export const CEREMONIES = ["poruwa", "hindu", "church", "nikah", "civil", "other"] as const;
export type Ceremony = (typeof CEREMONIES)[number];
export const CEREMONY_TYPES: string[] = [EventType.WEDDING, EventType.ENGAGEMENT];

/** Which auspicious-time wording applies, or null when the wizard shouldn't ask for one. */
export function auspiciousKind(type: string, ceremony: Ceremony | null | undefined): "nekath" | "muhurtham" | null {
  if (CEREMONY_TYPES.includes(type)) return ceremony === "poruwa" ? "nekath" : ceremony === "hindu" ? "muhurtham" : null;
  return type === EventType.HOMECOMING ? "nekath" : null; // homecomings keep their nekath; other types don't use one
}

const text = (max: number) => z.string().trim().max(max, "tooLong");
const required = (max: number) => text(max).min(1, "required");
// Empty form fields become null in the DB.
const optional = <T extends z.ZodType<string>>(schema: T) =>
  z.union([z.literal(""), schema]).optional().transform((v) => v || null);

// A four-digit year and a day that exists (no 30 February): Date round-trips only real dates unchanged.
const localDateTime = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/, "invalidDate")
  .refine((v) => {
    const time = Date.parse(`${v}:00Z`);
    return !Number.isNaN(time) && new Date(time).toISOString().slice(0, 16) === v;
  }, "invalidDate");

export const slugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9][a-z0-9-]{1,58}[a-z0-9]$/, "slugFormat");

export const functionSchema = z
  .object({
    name: required(100),
    // The same name for guests reading the page in Sinhala / Tamil (events offering those languages).
    nameSi: optional(text(100)),
    nameTa: optional(text(100)),
    startsAt: localDateTime,
    endsAt: optional(localDateTime),
    auspiciousAt: optional(localDateTime),
    venueName: optional(text(191)),
    venueAddress: optional(text(1000)),
    // http(s) only: this link is rendered on the guest page.
    mapUrl: optional(z.url({ protocol: /^https?$/, error: "invalidUrl" }).max(2000, "tooLong")),
    dressCode: optional(text(191)),
    notes: optional(text(2000)),
  })
  // Same-format local strings compare correctly as strings.
  .refine((f) => !f.endsAt || f.endsAt > f.startsAt, { path: ["endsAt"], message: "endBeforeStart" });

export const createEventSchema = z.object({
  type: z.enum(EventType),
  ceremony: z.enum(CEREMONIES).nullish(),
  // Started from a template seen elsewhere (e.g. "Create your own" on a guest page): its key.
  template: z.string().regex(/^[a-z0-9-]{1,100}$/).nullish(),
  honorees: z
    .array(text(90))
    .transform((names) => names.filter(Boolean))
    .pipe(z.array(z.string()).min(1, "required").max(2)),
  function: functionSchema,
  languages: z.array(z.enum(locales)).min(1, "pickLanguage"),
  slug: slugSchema,
});

export const renameSchema = z.object({ title: required(191) });
export const slugInputSchema = z.object({ slug: slugSchema });
export const passwordSchema = z.object({
  password: z.union([z.literal(""), z.string().min(6, "passwordLength").max(100, "tooLong")]),
});
export const deadlineSchema = z.object({
  rsvpDeadline: optional(z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "invalidDate")),
});

export type FunctionInput = z.input<typeof functionSchema>;
export type CreateEventInput = z.input<typeof createEventSchema>;

// "Kasun & Nadeesha" -> "kasun-nadeesha". Non-Latin names give "" and the host types a slug.
export function slugify(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60)
    .replace(/-+$/, "");
}

/**
 * Optional defaults for the create-event wizard, from links on the home page (/start → sign-up → wizard).
 * Anything invalid is dropped rather than rejected: these are only suggestions.
 */
export function wizardPrefill(params: Record<string, string | string[] | undefined>) {
  const one = (v: unknown) => (typeof v === "string" ? v.trim().slice(0, 90) : "");
  const type = z.enum(EventType).safeParse(params.type);
  const lang = z.enum(["si", "ta"]).safeParse(params.lang);
  const template = z.string().regex(/^[a-z0-9-]{1,100}$/).safeParse(params.tpl);
  return {
    type: type.success ? type.data : undefined,
    template: template.success ? template.data : undefined,
    honorees: [one(params.a), one(params.b)] as [string, string],
    extraLanguage: lang.success ? lang.data : undefined,
  };
}
export type WizardPrefill = ReturnType<typeof wizardPrefill>;
