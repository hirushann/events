import "server-only";
import { Inngest } from "inngest";
import { handleWebhook, sendBatch, type Spec } from "../messaging";
import { dueMessages, messagingEventIds, openEventIds, runDaily, sendReminders } from "../reminders";

// Background jobs (Inngest). Locally: `npx inngest-cli@latest dev` with INNGEST_DEV=1; in production set
// INNGEST_EVENT_KEY and INNGEST_SIGNING_KEY. Functions are served at /api/inngest.
export const inngest = new Inngest({ id: "event-platform" });

export const REMINDERS_NOW = "rsvp/reminders.send-now";
export const MESSAGES_SEND = "messaging/send";
export const WHATSAPP_WEBHOOK = "whatsapp/webhook";

// Meta allows ~80 messages/s per number; stay well under it and let other events' sends interleave.
const BATCH = 20;

/** Every morning (Sri Lanka time): due reminders and host summaries, one retryable step per event. */
export const dailyRsvp = inngest.createFunction(
  { id: "daily-rsvp", triggers: [{ cron: "TZ=Asia/Colombo 0 8 * * *" }] },
  async ({ step }) => {
    const ids = await step.run("open-events", () => openEventIds());
    const results = [];
    for (const id of ids) results.push(await step.run(`event-${id}`, () => runDaily(id)));
    // WhatsApp/SMS: queue today's reminders and day-before messages; the paced sender does the sending.
    const messaging = await step.run("messaging-events", () => messagingEventIds());
    for (const id of messaging) {
      const due = await step.run(`due-${id}`, () => dueMessages(id));
      if (due.length) await step.sendEvent(`queue-${id}`, due.map((d) => ({ name: MESSAGES_SEND, data: { eventId: id, ...d } })));
    }
    return { events: ids.length, results, messagingEvents: messaging.length };
  },
);

/** Host pressed "Send reminder now". */
export const remindersNow = inngest.createFunction(
  // One run per event at a time: two quick clicks would otherwise both pass the "already sent" check.
  { id: "rsvp-reminders-now", triggers: [{ event: REMINDERS_NOW }], concurrency: { limit: 1, key: "event.data.eventId" } },
  async ({ event, step }) => step.run("send", () => sendReminders(String(event.data.eventId), "now")),
);

/** Host sent invitations (or another message kind) to selected households: paced batches, stop when credits run out. */
export const sendMessages = inngest.createFunction(
  { id: "messaging-send", triggers: [{ event: MESSAGES_SEND }], concurrency: { limit: 1, key: "event.data.eventId" } },
  async ({ event, step }) => {
    const { eventId, householdIds, spec } = event.data as { eventId: string; householdIds: string[]; spec: Spec };
    const totals = { sent: 0, failed: 0, skipped: 0, noCredits: false };
    for (let i = 0; i < householdIds.length; i += BATCH) {
      const r = await step.run(`batch-${i / BATCH}`, () => sendBatch(eventId, householdIds.slice(i, i + BATCH), spec));
      totals.sent += r.sent;
      totals.failed += r.failed;
      totals.skipped += r.skipped;
      if (r.noCredits) return { ...totals, noCredits: true };
      if (i + BATCH < householdIds.length) await step.sleep(`pace-${i / BATCH}`, "1s");
    }
    return totals;
  },
);

/** WhatsApp webhook payloads (verified in the route): statuses and replies. */
export const whatsappWebhook = inngest.createFunction(
  { id: "whatsapp-webhook", triggers: [{ event: WHATSAPP_WEBHOOK }] },
  async ({ event, step }) => step.run("handle", () => handleWebhook(event.data.body)),
);

export const functions = [dailyRsvp, remindersNow, sendMessages, whatsappWebhook];
