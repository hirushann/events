// WhatsApp/SMS messaging rules shared by the send pipeline, the webhook and the host UI. No I/O here.
import { z } from "zod";

// ─── Credits ────────────────────────────────────────────────────────

/** Credits per message. SMS costs more: Sri Lankan SMS rates are higher than WhatsApp utility/marketing rates. */
export const CREDIT_COST = { WHATSAPP: 1, SMS: 2 } as const;

// shortcut: placeholder prices; set real LKR pack prices before launch.
export const CREDIT_PACKS = [
  { id: "p100", credits: 100, priceLkr: 1500 },
  { id: "p500", credits: 500, priceLkr: 6500 },
  { id: "p2000", credits: 2000, priceLkr: 22000 },
] as const;
export type CreditPackId = (typeof CREDIT_PACKS)[number]["id"];

// ─── Schedule ───────────────────────────────────────────────────────

/** WhatsApp/SMS reminders: days before the RSVP deadline for households that haven't replied, plus a day-before note. */
export const messagingScheduleSchema = z.object({
  reminderDays: z
    .array(z.coerce.number().int("invalid").min(1, "invalid").max(90, "invalid"))
    .max(5, "tooMany")
    .transform((d) => [...new Set(d)].sort((a, b) => b - a)),
  dayBefore: z.boolean(),
});
export type MessagingSchedule = z.output<typeof messagingScheduleSchema>;
export const DEFAULT_SCHEDULE: MessagingSchedule = { reminderDays: [], dayBefore: false };
export const readSchedule = (json: unknown): MessagingSchedule => {
  const parsed = messagingScheduleSchema.safeParse(json);
  return parsed.success ? parsed.data : DEFAULT_SCHEDULE;
};

/** Message.kind values; with the household they stop the same message going twice. */
export const KINDS = {
  invite: "wa:invite",
  reminder: (days: number) => `wa:reminder:${days}d`,
  dayBefore: (functionId: string) => `wa:daybefore:${functionId}`,
  reply: "wa:reply", // free-form answer inside WhatsApp's 24-hour window (acks, links)
} as const;

// ─── Quick replies ──────────────────────────────────────────────────

export type ReplyAction = "yes" | "no";
/** Quick-reply payload: which answer, and which of our messages it answers (so we know the household). */
export const replyPayload = (action: ReplyAction, messageId: string) => `rsvp:${action}:${messageId}`;
export function parseReplyPayload(payload: unknown): { action: ReplyAction; messageId: string } | null {
  const m = typeof payload === "string" ? /^rsvp:(yes|no):([A-Za-z0-9_-]{1,40})$/.exec(payload) : null;
  return m ? { action: m[1] as ReplyAction, messageId: m[2] } : null;
}

// Opt-out/in words people actually send, in English, Sinhala and Tamil.
const STOP = ["stop", "unsubscribe", "stop all", "නවත්වන්න", "එපා", "நிறுத்து", "வேண்டாம்"];
const START = ["start", "subscribe", "ආරම්භ කරන්න", "தொடங்கு"];
export function optKeyword(text: string): "stop" | "start" | null {
  const t = text.trim().toLowerCase().replace(/[.!]+$/, "");
  return STOP.includes(t) ? "stop" : START.includes(t) ? "start" : null;
}

// ─── Statuses ───────────────────────────────────────────────────────

export type Status = "QUEUED" | "SENT" | "DELIVERED" | "READ" | "FAILED";
const RANK: Record<Status, number> = { QUEUED: 0, SENT: 1, DELIVERED: 2, READ: 3, FAILED: 4 };
/** Webhooks arrive out of order: only move forward (a late "delivered" never undoes "read"). FAILED is final. */
export const advance = (current: Status, next: Status): Status => (current === "FAILED" || RANK[next] <= RANK[current] ? current : next);

// ─── Webhook payload (WhatsApp Cloud API) ───────────────────────────

const statusSchema = z.object({
  id: z.string(),
  status: z.enum(["sent", "delivered", "read", "failed"]),
  timestamp: z.string(),
  recipient_id: z.string().optional(),
  errors: z.array(z.object({ code: z.number().optional(), title: z.string().optional(), message: z.string().optional() })).optional(),
});
const inboundSchema = z.object({
  from: z.string(),
  id: z.string(),
  type: z.string(),
  text: z.object({ body: z.string() }).optional(),
  button: z.object({ payload: z.string().optional(), text: z.string().optional() }).optional(),
  interactive: z.object({ button_reply: z.object({ id: z.string() }).optional() }).optional(),
});
const webhookSchema = z.object({
  object: z.literal("whatsapp_business_account"),
  entry: z.array(z.object({ changes: z.array(z.object({ value: z.object({ statuses: z.array(statusSchema).optional(), messages: z.array(inboundSchema).optional() }) })) })),
});

export type StatusUpdate = { providerMessageId: string; status: Status; at: Date; error?: string; errorCode?: number };
export type Inbound = { from: string; id: string; payload?: string; text?: string };

/** Statuses and inbound replies from a webhook body; unknown shapes yield nothing (Meta also sends other events). */
export function parseWebhook(body: unknown): { statuses: StatusUpdate[]; inbound: Inbound[] } {
  const parsed = webhookSchema.safeParse(body);
  if (!parsed.success) return { statuses: [], inbound: [] };
  const values = parsed.data.entry.flatMap((e) => e.changes.map((c) => c.value));
  return {
    statuses: values.flatMap((v) =>
      (v.statuses ?? []).map((s) => ({
        providerMessageId: s.id,
        status: s.status.toUpperCase() as Status,
        at: new Date(Number(s.timestamp) * 1000),
        error: s.errors?.map((e) => [e.code, e.title ?? e.message].filter(Boolean).join(" ")).join("; ") || undefined,
        errorCode: s.errors?.[0]?.code,
      })),
    ),
    inbound: values.flatMap((v) =>
      (v.messages ?? []).map((m) => ({
        from: m.from,
        id: m.id,
        payload: m.button?.payload ?? m.interactive?.button_reply?.id,
        text: m.text?.body ?? m.button?.text,
      })),
    ),
  };
}

/** Phone → WhatsApp/SMS digits with country code ("077 123 4567" → "94771234567"). */
export const toMsisdn = (phone: string) => {
  const digits = phone.replace(/\D/g, "");
  return digits.startsWith("0") ? `94${digits.slice(1)}` : digits;
};
