import "server-only";
import { getTranslations } from "next-intl/server";
import { INTL_LOCALE } from "@/lib/design/data";
import { clockTime } from "@/lib/datetime";
import { CREDIT_COST, KINDS, advance, optKeyword, parseReplyPayload, parseWebhook, replyPayload, toMsisdn, type Status } from "@/lib/messaging";
import { rsvpClosed } from "@/lib/rsvp-rules";
import type { Locale } from "@/i18n/config";
import { whatsappAccount, type WhatsAppAccount } from "./channels";
import { db } from "./db";
import { cardSig, eventLanguages, getGuestEvent, guestUrl, householdLocale } from "./guest";
import { smsProvider, type SmsProvider } from "./sms";
import { UNREACHABLE_CODES, WhatsAppError, sendTemplate, sendText, type TemplateComponent } from "./whatsapp";
import { appUrl } from "@/lib/app-url";

// WhatsApp-first messaging with SMS fallback. Every send is a Message row (QUEUED → SENT/DELIVERED/READ or FAILED)
// and spends event credits; credits are refunded when the provider rejects the message.

/** Short personal link used in messages and as the WhatsApp URL button suffix (template URL: <APP_URL>/i/{{1}}). */
export const shortLink = (token: string, rest = "") => `${appUrl()}/i/${token}${rest}`;

export type Spec = { type: "invite" } | { type: "reminder"; days: number } | { type: "dayBefore"; functionId: string };
const kindOf = (spec: Spec) => (spec.type === "invite" ? KINDS.invite : spec.type === "reminder" ? KINDS.reminder(spec.days) : KINDS.dayBefore(spec.functionId));

export type BatchResult = { sent: number; failed: number; skipped: number; noCredits: boolean };

/** Spends credits atomically; false when the balance is too low (nothing is spent). */
export async function charge(eventId: string, cost: number) {
  const { count } = await db.event.updateMany({ where: { id: eventId, messageCredits: { gte: cost } }, data: { messageCredits: { decrement: cost } } });
  return count === 1;
}
const refund = (eventId: string, cost: number) => db.event.update({ where: { id: eventId }, data: { messageCredits: { increment: cost } } });

type Ctx = Awaited<ReturnType<typeof loadContext>>;

async function loadContext(eventId: string) {
  const event = await db.event.findFirst({ where: { id: eventId, deletedAt: null }, include: { functions: { orderBy: [{ sortOrder: "asc" }, { startsAt: "asc" }] } } });
  if (!event) return null;
  const guest = await getGuestEvent(event.slug);
  return {
    event,
    languages: eventLanguages(event),
    wa: await whatsappAccount(),
    sms: await smsProvider(),
    cardUrl: guest?.card ? `${appUrl()}/e/${event.slug}/card/${guest.card.hash}-${cardSig(event.id, guest.card.hash)}.jpg` : null,
  };
}

type HouseholdRow = { id: string; name: string; phone: string | null; inviteToken: string; preferredLanguage: string | null; optedOutAt: Date | null; invitations: { functionId: string }[] };

/** Body texts for a household in its language: WhatsApp template parameters and the SMS fallback text. */
async function content(ctx: NonNullable<Ctx>, h: HouseholdRow, spec: Spec) {
  const locale: Locale = householdLocale(h.preferredLanguage, ctx.languages);
  const t = await getTranslations({ locale, namespace: "messaging.sms" });
  const { event } = ctx;
  const fmt = (d: Date, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(INTL_LOCALE[locale], { ...o, timeZone: event.timezone }).format(d);
  const link = shortLink(h.inviteToken);
  if (spec.type === "dayBefore") {
    const fn = event.functions.find((f) => f.id === spec.functionId)!;
    const params = [h.name, fn.name, `${fmt(fn.startsAt, { dateStyle: "medium" })}, ${clockTime(fn.startsAt, event.timezone, INTL_LOCALE[locale])}`, fn.venueName ?? ""];
    const map = shortLink(h.inviteToken, `/map/${fn.id}`);
    return { locale, params, sms: t("dayBefore", { name: h.name, fn: fn.name, when: params[2], venue: params[3], map }), urlSuffix: `${h.inviteToken}/map/${fn.id}` };
  }
  const first = event.functions.find((f) => h.invitations.some((i) => i.functionId === f.id)) ?? event.functions[0];
  const date = first ? fmt(first.startsAt, { dateStyle: "long" }) : "";
  if (spec.type === "invite") {
    return { locale, params: [h.name, event.title, date], sms: t("invite", { name: h.name, title: event.title, date, link }), urlSuffix: h.inviteToken };
  }
  const deadline = event.rsvpDeadline ? fmt(event.rsvpDeadline, { dateStyle: "long" }) : date;
  return { locale, params: [h.name, event.title, deadline], sms: t("reminder", { name: h.name, title: event.title, deadline, link }), urlSuffix: h.inviteToken };
}

function components(spec: Spec, params: string[], messageId: string, urlSuffix: string, cardUrl: string | null): TemplateComponent[] {
  const body: TemplateComponent = { type: "body", parameters: params.map((text) => ({ type: "text", text: text || "-" })) };
  if (spec.type === "dayBefore") return [body, { type: "button", sub_type: "url", index: "0", parameters: [{ type: "text", text: urlSuffix }] }];
  const buttons: TemplateComponent[] = [
    { type: "button", sub_type: "quick_reply", index: "0", parameters: [{ type: "payload", payload: replyPayload("yes", messageId) }] },
    { type: "button", sub_type: "quick_reply", index: "1", parameters: [{ type: "payload", payload: replyPayload("no", messageId) }] },
    { type: "button", sub_type: "url", index: "2", parameters: [{ type: "text", text: urlSuffix }] },
  ];
  const header: TemplateComponent[] = spec.type === "invite" && cardUrl ? [{ type: "header", parameters: [{ type: "image", image: { link: cardUrl } }] }] : [];
  return [...header, body, ...buttons];
}

/** SMS for one household (fallback, or the only channel when WhatsApp isn't connected). */
async function sendSms(ctx: NonNullable<Ctx>, sms: SmsProvider, h: HouseholdRow, kind: string, text: string): Promise<"sent" | "failed" | "noCredits"> {
  if (!(await charge(ctx.event.id, CREDIT_COST.SMS))) return "noCredits";
  const msg = await db.message.create({ data: { eventId: ctx.event.id, householdId: h.id, channel: "SMS", kind, to: toMsisdn(h.phone!), body: text, cost: CREDIT_COST.SMS } });
  try {
    const { id } = await sms.send(toMsisdn(h.phone!), text);
    await db.message.update({ where: { id: msg.id }, data: { status: "SENT", providerMessageId: id, sentAt: new Date() } });
    return "sent";
  } catch (e) {
    await db.message.update({ where: { id: msg.id }, data: { status: "FAILED", error: String(e).slice(0, 1000), cost: 0 } });
    await refund(ctx.event.id, CREDIT_COST.SMS);
    return "failed";
  }
}

async function deliver(ctx: NonNullable<Ctx>, h: HouseholdRow, spec: Spec): Promise<"sent" | "failed" | "skipped" | "noCredits"> {
  if (h.optedOutAt || !h.phone) return "skipped";
  const kind = kindOf(spec);
  const already = await db.message.findFirst({ where: { eventId: ctx.event.id, householdId: h.id, kind, status: { not: "FAILED" } }, select: { id: true } });
  if (already) return "skipped";
  const c = await content(ctx, h, spec);
  const wa = ctx.wa;

  if (wa) {
    if (!(await charge(ctx.event.id, CREDIT_COST.WHATSAPP))) return "noCredits";
    const to = toMsisdn(h.phone);
    const msg = await db.message.create({ data: { eventId: ctx.event.id, householdId: h.id, channel: "WHATSAPP", kind, to, body: c.params.join(" | "), cost: CREDIT_COST.WHATSAPP } });
    try {
      const template = wa.templates[spec.type];
      const id = await sendTemplate(wa, to, template, wa.languages[c.locale], components(spec, c.params, msg.id, c.urlSuffix, ctx.cardUrl));
      await db.message.update({ where: { id: msg.id }, data: { status: "SENT", providerMessageId: id, sentAt: new Date() } });
      return "sent";
    } catch (e) {
      await db.message.update({ where: { id: msg.id }, data: { status: "FAILED", error: String(e).slice(0, 1000), cost: 0 } });
      await refund(ctx.event.id, CREDIT_COST.WHATSAPP);
      // Only fall back when the number can't get WhatsApp; config/auth errors would fail for everyone.
      if (!(e instanceof WhatsAppError && e.code && UNREACHABLE_CODES.has(e.code)) || !ctx.sms) return "failed";
    }
  }
  if (!ctx.sms) return "skipped";
  return sendSms(ctx, ctx.sms, h, kind, c.sms);
}

const householdSelect = { id: true, name: true, phone: true, inviteToken: true, preferredLanguage: true, optedOutAt: true, invitations: { select: { functionId: true } } } as const;

/**
 * Sends one kind of message to the given households of a published event, one at a time. Stops at the first
 * household it can't pay for (noCredits). Skips opted-out households, ones without a phone, and repeats.
 */
export async function sendBatch(eventId: string, householdIds: string[], spec: Spec): Promise<BatchResult> {
  const result: BatchResult = { sent: 0, failed: 0, skipped: 0, noCredits: false };
  const ctx = await loadContext(eventId);
  if (!ctx || ctx.event.status !== "PUBLISHED" || (!ctx.wa && !ctx.sms)) return { ...result, skipped: householdIds.length };
  const households = await db.household.findMany({ where: { id: { in: householdIds }, eventId, deletedAt: null }, select: householdSelect });
  for (const h of households) {
    const r = await deliver(ctx, h, spec);
    if (r === "noCredits") return { ...result, noCredits: true, skipped: result.skipped + (households.length - result.sent - result.failed - result.skipped) };
    result[r]++;
  }
  return result;
}

/** Households that should get a scheduled message today: non-responders (reminders) or attendees of tomorrow's function. */
export async function recipientsFor(eventId: string, spec: Spec): Promise<string[]> {
  const rows = await db.household.findMany({
    where: { eventId, deletedAt: null, optedOutAt: null, phone: { not: null } },
    select: { id: true, guests: { where: { deletedAt: null }, select: { rsvps: { select: { functionId: true, status: true } } } } },
  });
  if (spec.type === "dayBefore") return rows.filter((h) => h.guests.some((g) => g.rsvps.some((r) => r.functionId === spec.functionId && r.status === "ATTENDING"))).map((h) => h.id);
  return rows.filter((h) => h.guests.every((g) => g.rsvps.every((r) => r.status === "PENDING" || r.status === "MAYBE"))).map((h) => h.id);
}

// ─── Webhook ────────────────────────────────────────────────────────

// shortcut: retries of the same inbound message are deduped in memory per process; use a table if replies double up.
const seenInbound = new Set<string>();

async function reply(wa: WhatsAppAccount, to: string, text: string, eventId?: string, householdId?: string) {
  try {
    const id = await sendText(wa, to, text);
    if (eventId) await db.message.create({ data: { eventId, householdId, channel: "WHATSAPP", kind: KINDS.reply, to, body: text, status: "SENT", providerMessageId: id, sentAt: new Date() } });
  } catch (e) {
    console.error("[whatsapp] reply failed", e);
  }
}

/** Status updates (sent/delivered/read/failed) and guest replies (quick replies, STOP/START). */
export async function handleWebhook(body: unknown) {
  const { statuses, inbound } = parseWebhook(body);

  for (const s of statuses) {
    const msg = await db.message.findFirst({ where: { providerMessageId: s.providerMessageId, channel: "WHATSAPP" } });
    if (!msg) continue;
    const status = advance(msg.status as Status, s.status);
    if (status === msg.status) continue;
    // Conditional on the status we read: of two concurrent callbacks for one message, only one moves it on (and
    // so only one refunds and falls back to SMS).
    const { count } = await db.message.updateMany({
      where: { id: msg.id, status: msg.status },
      data: {
        status,
        ...(status === "SENT" && { sentAt: s.at }),
        ...(status === "DELIVERED" && { deliveredAt: s.at }),
        ...(status === "READ" && { readAt: s.at, deliveredAt: msg.deliveredAt ?? s.at }),
        ...(status === "FAILED" && { error: s.error ?? "failed", cost: 0 }),
      },
    });
    if (!count || status !== "FAILED") continue;
    if (msg.cost) await refund(msg.eventId, msg.cost);
    // Number not on WhatsApp (reported after the send): try SMS once, same kind so the dedupe still holds.
    if (s.errorCode && UNREACHABLE_CODES.has(s.errorCode) && msg.householdId && msg.kind !== KINDS.reply) {
      const ctx = await loadContext(msg.eventId);
      const h = await db.household.findFirst({ where: { id: msg.householdId, deletedAt: null }, select: householdSelect });
      if (ctx?.sms && h?.phone && !h.optedOutAt) {
        const spec: Spec = msg.kind === KINDS.invite ? { type: "invite" } : msg.kind.startsWith("wa:daybefore:") ? { type: "dayBefore", functionId: msg.kind.slice(13) } : { type: "reminder", days: Number(msg.kind.match(/(\d+)d$/)?.[1] ?? 0) };
        await sendSms(ctx, ctx.sms, h, msg.kind, (await content(ctx, h, spec)).sms);
      }
    }
  }

  const wa = inbound.length ? await whatsappAccount() : null;
  for (const m of inbound) {
    if (seenInbound.has(m.id)) continue;
    seenInbound.add(m.id);
    if (seenInbound.size > 5000) seenInbound.clear();
    await handleInbound(wa, m);
  }
}

async function handleInbound(wa: WhatsAppAccount | null, m: { from: string; payload?: string; text?: string }) {
  const keyword = m.text ? optKeyword(m.text) : null;
  if (keyword) {
    // Opt-out is per phone number, across every event that has it.
    const all = await db.household.findMany({ where: { deletedAt: null, phone: { not: null } }, select: { id: true, phone: true, eventId: true, preferredLanguage: true } });
    const mine = all.filter((h) => toMsisdn(h.phone!) === m.from);
    if (!mine.length) return;
    await db.household.updateMany({ where: { id: { in: mine.map((h) => h.id) } }, data: { optedOutAt: keyword === "stop" ? new Date() : null } });
    const t = await getTranslations({ locale: mine[0].preferredLanguage === "si" || mine[0].preferredLanguage === "ta" ? mine[0].preferredLanguage : "en", namespace: "messaging.ack" });
    if (wa) await reply(wa, m.from, t(keyword === "stop" ? "optedOut" : "optedIn"), mine[0].eventId, mine[0].id);
    return;
  }

  const p = parseReplyPayload(m.payload);
  if (!p) return;
  const msg = await db.message.findFirst({ where: { id: p.messageId, channel: "WHATSAPP" } });
  const h = msg?.householdId
    ? await db.household.findFirst({
        where: { id: msg.householdId, deletedAt: null },
        include: { event: { include: { functions: true } }, guests: { where: { deletedAt: null }, select: { id: true } }, invitations: true },
      })
    : null;
  // The payload names one of our messages; it must come back from the number we sent it to.
  if (!msg || !h?.phone || toMsisdn(h.phone) !== m.from || h.event.deletedAt) return;
  const languages = eventLanguages(h.event);
  const locale = householdLocale(h.preferredLanguage, languages);
  const t = await getTranslations({ locale, namespace: "messaging.ack" });
  const link = shortLink(h.inviteToken);
  const say = (text: string) => (wa ? reply(wa, m.from, text, h.eventId, h.id) : Promise.resolve());

  if (h.event.status !== "PUBLISHED" || rsvpClosed(h.event.rsvpDeadline)) return say(t("closed", { link }));
  // One tap = a whole answer only when there's a single function to answer for; otherwise send the link.
  const fns = h.invitations.map((i) => i.functionId);
  if (h.event.functions.length !== 1 || fns.length !== 1) return say(t("choose", { link }));

  const status = p.action === "yes" ? "ATTENDING" : "DECLINED";
  const now = new Date();
  await db.$transaction(
    h.guests.map((g) =>
      db.rSVP.upsert({
        where: { guestId_functionId: { guestId: g.id, functionId: fns[0] } },
        create: { guestId: g.id, functionId: fns[0], status, respondedAt: now },
        update: { status, respondedAt: now },
      }),
    ),
  );
  await say(t(p.action === "yes" ? "attending" : "declined", { title: h.event.title, link }));
}

/** Where a short link goes: the household's personal page, or (…/map/<functionId>) that function's map. */
export async function resolveShortLink(token: string, rest: string[]) {
  if (!/^[A-Za-z0-9_-]{16,64}$/.test(token)) return null;
  const h = await db.household.findFirst({ where: { inviteToken: token, deletedAt: null }, include: { event: { include: { functions: true } } } });
  if (!h || h.event.deletedAt) return null;
  if (rest[0] === "map" && rest[1]) {
    const fn = h.event.functions.find((f) => f.id === rest[1]);
    if (!fn) return null;
    const q = [fn.venueName, fn.venueAddress].filter(Boolean).join(", ");
    return fn.mapUrl ?? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q || h.event.title)}`;
  }
  const languages = eventLanguages(h.event);
  return guestUrl(h.event.slug, languages, householdLocale(h.preferredLanguage, languages), h.inviteToken);
}
