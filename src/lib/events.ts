// Zod schemas shared by the event forms (client) and Server Actions (server).
// Error messages are keys under `errors.*` in the message files.
import { z } from "zod";
import { EventType } from "@/generated/prisma/enums";
import { locales } from "@/i18n/config";

export const DEFAULT_TIMEZONE = "Asia/Colombo";

// Event types whose invitation names two people.
export const COUPLE_TYPES: string[] = [EventType.WEDDING, EventType.ENGAGEMENT, EventType.HOMECOMING];

const text = (max: number) => z.string().trim().max(max, "tooLong");
const required = (max: number) => text(max).min(1, "required");
// Empty form fields become null in the DB.
const optional = <T extends z.ZodType<string>>(schema: T) =>
  z.union([z.literal(""), schema]).optional().transform((v) => v || null);

const localDateTime = z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/, "invalidDate");

export const slugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9][a-z0-9-]{1,58}[a-z0-9]$/, "slugFormat");

export const functionSchema = z
  .object({
    name: required(100),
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
