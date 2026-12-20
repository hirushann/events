import "server-only";
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { cacheLife, cacheTag } from "next/cache";
import { cookies } from "next/headers";
import { connection } from "next/server";
import { cache } from "react";
import { placeholderData } from "@/lib/design/data";
import { designText, designToHtml, fontsUsed } from "@/lib/design/render-html";
import { designDocSchema, fontsCssUrl, hasAnimation } from "@/lib/design/schema";
import { guestPath, readCardByLanguage, readFunctionNames, readGuestPage } from "@/lib/guest-page";
import { isLocale, type Locale } from "@/i18n/config";
import { db } from "./db";
import { findCardDesign } from "./designs";
import { renderHash } from "./render";
import { appUrl } from "@/lib/app-url";

// Cache tags for the public guest page. Every host mutation that changes what guests see calls
// updateTag(eventTag(id)); slugTag also clears "not found" results cached for a slug that becomes taken.
export const eventTag = (eventId: string) => `event:${eventId}`;
export const slugTag = (slug: string) => `event-slug:${slug}`;

/** Everything the public page shows, cached until the host changes it. Contains passwordHash: server-only. */
export async function getGuestEvent(slug: string) {
  "use cache";
  cacheTag(slugTag(slug));
  cacheLife("max");

  const event = await db.event.findFirst({
    where: { slug, deletedAt: null, status: { not: "ARCHIVED" } },
    include: {
      functions: { orderBy: [{ sortOrder: "asc" }, { startsAt: "asc" }] },
    },
  });
  if (!event) return null;
  cacheTag(eventTag(event.id));

  const languages = (Array.isArray(event.languages) ? event.languages : []).filter(isLocale);
  const designRow = await findCardDesign(event); // first page is the card
  const buildCard = (row: NonNullable<typeof designRow>) => {
    const design = designDocSchema.parse(row.design).pages[0];
    const data = placeholderData(event, event.functions[0], design.language);
    // A card that moves is shown live (HTML, fonts cut to its own characters); a still one stays the cached image.
    const animated = hasAnimation(design)
      ? { html: designToHtml(design, data, undefined, { animate: true }), fontsUrl: fontsCssUrl(fontsUsed(design), designText(design, data)) }
      : null;
    return { designId: row.id, width: design.width, height: design.height, hash: renderHash([design], data), data, animated, entrance: design.entrance, palette: design.palette };
  };
  const card = designRow ? buildCard(designRow) : null;
  // A language's own card (Design tab: "card for Sinhala guests"), when the host made one. The entrance stays the main card's.
  const cards: Partial<Record<Locale, NonNullable<typeof card>>> = {};
  for (const [lang, designId] of Object.entries(readCardByLanguage(event.cardByLanguage))) {
    if (!card || designId === card.designId || !languages.includes(lang as Locale)) continue;
    const row = await db.design.findFirst({ where: { id: designId, eventId: event.id } });
    if (row) cards[lang as Locale] = { ...buildCard(row), entrance: card.entrance };
  }
  // The template the card started from, offered to guests as "Create your own" (free events only).
  const template = designRow?.templateId
    ? await db.template.findFirst({ where: { id: designRow.templateId, isActive: true }, select: { key: true } })
    : null;

  return {
    id: event.id,
    slug: event.slug,
    title: event.title,
    type: event.type,
    ceremony: event.ceremony,
    timezone: event.timezone,
    languages: languages.length ? languages : (["en"] as Locale[]),
    passwordHash: event.passwordHash,
    rsvpDeadline: event.rsvpDeadline,
    openRsvp: event.openRsvp,
    // Drafts are cached like any event but only shown with a host preview key (see isPreview).
    published: event.status === "PUBLISHED",
    page: readGuestPage(event.page),
    functions: event.functions.map((f) => ({
      id: f.id,
      name: f.name,
      names: readFunctionNames(f.translations),
      startsAt: f.startsAt,
      endsAt: f.endsAt,
      auspiciousAt: f.auspiciousAt,
      venueName: f.venueName,
      venueAddress: f.venueAddress,
      mapUrl: f.mapUrl,
      dressCode: f.dressCode,
      notes: f.notes,
    })),
    card,
    cards,
    // Free events carry a small "Made with" line; paid plans are unbranded.
    branding: event.plan === "FREE" ? { templateKey: template?.key ?? null } : null,
  };
}
export type GuestEvent = NonNullable<Awaited<ReturnType<typeof getGuestEvent>>>;

const TOKEN = /^[A-Za-z0-9_-]{16,64}$/;

/** A household's personal-link token: 192 random bits, URL-safe. Replacing it revokes the old link. */
export const newInviteToken = () => randomBytes(24).toString("base64url");


/** The event's guest languages (first = default), never empty. */
export function eventLanguages(event: { languages: unknown }): Locale[] {
  const langs = (Array.isArray(event.languages) ? event.languages : []).filter(isLocale);
  return langs.length ? langs : ["en"];
}

/** A household's language for its personal link: its preferred one if the event offers it. */
export const householdLocale = (pref: string | null | undefined, languages: Locale[]) =>
  isLocale(pref) && languages.includes(pref) ? pref : languages[0];

/** Absolute guest page URL in a language; with a token it's a household's personal link. */
export const guestUrl = (slug: string, languages: Locale[], locale: Locale, token?: string) =>
  `${appUrl()}${guestPath(slug, locale, languages)}${token ? `?t=${token}` : ""}`;

/** Household for a personal link (?t=). Not cached: tokens are per guest and revocable. Deduped per request. */
export const findHousehold = cache(async (eventId: string, token: unknown) => {
  if (typeof token !== "string" || !TOKEN.test(token)) return null;
  await connection(); // the DB driver reads the clock; without this, dev's runtime prerender rejects it
  return db.household.findFirst({
    where: { eventId, inviteToken: token, deletedAt: null },
    select: { name: true, openedAt: true, invitations: { select: { functionId: true } } },
  });
});

// Password gate: an HttpOnly cookie holding an HMAC of the event id and current password hash,
// so changing or removing the password invalidates every pass.
const gateCookie = (eventId: string) => `ep_${eventId}`;
function hmac(value: string) {
  const secret = process.env.AUTH_SECRET;
  if (!secret) throw new Error("AUTH_SECRET is not set");
  return createHmac("sha256", secret).update(value).digest("base64url");
}
const gateValue = (eventId: string, passwordHash: string) => hmac(`${eventId}:${passwordHash}`);
const safeEqual = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

/**
 * Host preview of an unpublished (draft) event: ?preview=<expiry>.<signature>. Anyone the host shares the link with
 * can see the draft, so it expires (PREVIEW_DAYS, counted from the start of the day so the link stays the same all
 * day): a preview is for checking the card with family, not a free published invitation.
 */
const PREVIEW_DAYS = 14;
const DAY_MS = 24 * 60 * 60 * 1000;
const previewSig = (eventId: string, expires: number) => hmac(`preview:${eventId}:${expires}`).slice(0, 22);
export function previewKey(eventId: string, now = Date.now()) {
  const expires = (Math.floor(now / DAY_MS) + PREVIEW_DAYS) * DAY_MS;
  return `${expires.toString(36)}.${previewSig(eventId, expires)}`;
}
/** Signed card file name for messages (WhatsApp header image): works even when the event has a password. */
export const cardSig = (eventId: string, hash: string) => hmac(`card:${eventId}:${hash}`).slice(0, 16);

export function isPreview(eventId: string, value: unknown, now = Date.now()): boolean {
  if (typeof value !== "string" || value.length > 60) return false;
  const [exp, sig] = value.split(".");
  const expires = parseInt(exp ?? "", 36);
  if (!sig || !Number.isFinite(expires) || expires < now) return false;
  return safeEqual(sig, previewSig(eventId, expires));
}

export async function hasGatePass(eventId: string, passwordHash: string): Promise<boolean> {
  const value = (await cookies()).get(gateCookie(eventId))?.value;
  const expected = gateValue(eventId, passwordHash);
  return !!value && safeEqual(value, expected);
}

export async function grantGatePass(eventId: string, passwordHash: string) {
  (await cookies()).set(gateCookie(eventId), gateValue(eventId, passwordHash), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/e",
    maxAge: 60 * 60 * 24 * 30,
  });
}
