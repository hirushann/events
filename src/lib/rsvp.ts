// RSVP input schemas (Server Actions, host question editor). The rules themselves are in rsvp-rules.ts.
import { z } from "zod";

import { QUESTION_TYPES } from "./rsvp-rules";

export * from "./rsvp-rules";

const text = (max: number) => z.string().trim().max(max, "tooLong");

/** Host's question editor. Choice questions need 2–20 distinct options; others have none. */
export const questionSchema = z
  .object({
    label: text(300).min(1, "required"),
    type: z.enum(QUESTION_TYPES),
    options: z.array(text(100).min(1, "required")).max(20, "tooMany"),
    required: z.boolean(),
    functionId: z.string().max(40), // "" = asked once for the whole event
  })
  .transform((q) => ({ ...q, options: q.type.endsWith("CHOICE") ? [...new Set(q.options)] : [] }))
  .refine((q) => !q.type.endsWith("CHOICE") || q.options.length >= 2, { path: ["options"], message: "twoOptions" });

/** Options column (JSON) from the DB; anything odd becomes []. */
export const readOptions = (json: unknown): string[] => (Array.isArray(json) ? json.filter((o): o is string => typeof o === "string") : []);

const answer = z.union([z.string().max(500), z.array(z.string().max(100)).max(20), z.boolean()]);
const key = z.string().min(1).max(40);

/** What the guest form sends. `id` = an existing guest; extras (plus-one / spare seats) come without one. */
export const rsvpSchema = z.object({
  people: z
    .array(
      z.object({
        id: key.optional(),
        name: text(120).optional(),
        responses: z.record(key, z.enum(["ATTENDING", "DECLINED"])),
        answers: z.record(key, answer),
      }),
    )
    .min(1)
    .max(60),
  /** Optional words for the hosts (a blessing for the couple). Empty removes an earlier one. */
  note: z.string().trim().max(600).optional(),
});
export type RsvpInput = z.input<typeof rsvpSchema>;

/** Open-link form: who's replying. The phone is how we find their household. */
export const openRsvpSchema = z.object({
  name: text(120).min(1, "required"),
  phone: z.string().trim().regex(/^\+?[0-9 ()-]{6,20}$/, "invalidPhone"),
});
