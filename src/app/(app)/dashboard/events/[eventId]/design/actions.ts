"use server";

import { skipsAuspicious } from "@/lib/events";
import { randomUUID } from "node:crypto";
import { redirect } from "next/navigation";
import { updateTag } from "next/cache";
import { after } from "next/server";
import { z } from "zod";
import { applyBrandKit, brandKitSchema, readBrandKit } from "@/lib/design/brand";
import { adaptDoc, FORMAT_KEYS, FORMATS } from "@/lib/design/formats";
import { designDocSchema, designSchema, type DesignDoc } from "@/lib/design/schema";
import { fail, invalid, ok, type Result } from "@/lib/result";
import { requireEventAccess } from "@/server/access";
import { db } from "@/server/db";
import { bgRemovalEnabled, findCardDesign, loadEventDesign } from "@/server/designs";
import { readCardByLanguage, siblingTemplateKey } from "@/lib/guest-page";
import { eventLanguages, eventTag } from "@/server/guest";
import { getRender } from "@/server/render";
import { localPath, localUploadsEnabled, signLocalUpload } from "@/server/local-uploads";
import { presignUpload, publicHost, publicUrl, putObject, storageConfigured } from "@/server/storage";

const access = (eventId: unknown) => requireEventAccess(typeof eventId === "string" ? eventId : "", "COHOST");
const id = z.string().min(1).max(40);
const format = z.enum(FORMAT_KEYS);
const editorUrl = (eventId: string, designId: string) => `/dashboard/events/${eventId}/design?d=${designId}`;

const MAX_VERSIONS = 20;
const VERSION_GAP_MS = 60_000; // autosaves within a minute update the latest version instead of adding one

/** Every event design starts with the event's brand kit, if it has one. */
const branded = (doc: DesignDoc, kitJson: unknown) => {
  const kit = readBrandKit(kitJson);
  return kit ? applyBrandKit(doc, kit) : doc;
};

/** New card design from a gallery template (templates are single cards). */
export async function chooseTemplate(eventId: unknown, templateId: unknown): Promise<Result> {
  const { event } = await access(eventId);
  const tid = id.safeParse(templateId);
  const template = tid.success && (await db.template.findFirst({ where: { id: tid.data, isActive: true } }));
  if (!template) return fail("notFound");
  const page = designSchema.parse(template.design);
  // A church, Nikah or registry wedding has no auspicious time: its card starts without that line.
  if (skipsAuspicious(event.type, event.ceremony)) page.elements = page.elements.filter((el) => el.type !== "text" || !el.text.includes("{{nekath}}"));
  const doc = branded({ version: 2, pages: [page] }, event.brandKit);
  const created = await db.design.create({
    data: { eventId: event.id, templateId: template.id, format: "card", name: template.name, design: doc },
    select: { id: true },
  });
  await makeInvitationCard(event.id, created.id); // a newly chosen template becomes the guest page card
  redirect(`${editorUrl(event.id, created.id)}&flash=applied`);
}

/** Blank design in any format, in the brand kit's colours. */
export async function createBlankDesign(eventId: unknown, input: unknown): Promise<Result> {
  const { event } = await access(eventId);
  const f = format.safeParse(input);
  if (!f.success) return invalid(f.error);
  const kit = readBrandKit(event.brandKit);
  const first = Array.isArray(event.languages) ? event.languages[0] : null;
  const page = designSchema.parse({
    version: 1,
    ...FORMATS[f.data],
    language: first === "si" || first === "ta" ? first : "en",
    palette: kit?.palette ?? { primary: "#B08D57", secondary: "#E9DCC3", text: "#3B3127", background: "#FBF7F0" },
    background: { type: "color", color: "background" },
    elements: [],
  });
  const created = await db.design.create({ data: { eventId: event.id, format: f.data, design: { version: 2, pages: [page] } }, select: { id: true } });
  if (f.data === "card") await makeInvitationCard(event.id, created.id);
  redirect(editorUrl(event.id, created.id));
}

async function makeInvitationCard(eventId: string, designId: string) {
  await db.event.update({ where: { id: eventId }, data: { cardDesignId: designId } });
  updateTag(eventTag(eventId));
}

/** Makes one of the event's card designs the invitation guests see. */
export async function setCardDesign(eventId: unknown, designId: unknown): Promise<Result> {
  const { event } = await access(eventId);
  const did = id.safeParse(designId);
  if (!did.success) return invalid(did.error);
  const row = await db.design.findFirst({ where: { id: did.data, eventId: event.id, format: "card" }, select: { id: true } });
  if (!row) return fail("notFound");
  await makeInvitationCard(event.id, row.id);
  return ok();
}

const otherLanguage = z.enum(["en", "si", "ta"]);

async function saveLanguageCard(event: { id: string; cardDesignId: string | null; cardByLanguage: unknown }, lang: "en" | "si" | "ta", designId: string | null) {
  // An event that never picked its card shows the newest one. Pin today's main card first, so a newer
  // language version does not quietly become everyone's card.
  const main = await findCardDesign(event);
  if (main && main.id !== event.cardDesignId && main.id !== designId) await db.event.update({ where: { id: event.id }, data: { cardDesignId: main.id } });
  const map = readCardByLanguage(event.cardByLanguage);
  if (designId) map[lang] = designId;
  else delete map[lang];
  await db.event.update({ where: { id: event.id }, data: { cardByLanguage: map } });
  updateTag(eventTag(event.id));
}

/** Shows this card design to guests who read the page in one language (null: back to the main card). */
export async function setLanguageCard(eventId: unknown, designId: unknown, language: unknown): Promise<Result> {
  const { event } = await access(eventId);
  const lang = otherLanguage.safeParse(language);
  if (!lang.success || !eventLanguages(event).includes(lang.data)) return fail("invalid");
  if (designId === null) {
    await saveLanguageCard(event, lang.data, null);
    return ok();
  }
  const did = id.safeParse(designId);
  if (!did.success) return invalid(did.error);
  const row = await db.design.findFirst({ where: { id: did.data, eventId: event.id, format: "card" }, select: { id: true } });
  if (!row) return fail("notFound");
  await saveLanguageCard(event, lang.data, row.id);
  return ok();
}

/**
 * Makes this card's version for another language and shows it to that language's guests. A card that came from
 * a template starts from the template's own translation (wording already in that language); any other card is
 * copied with its language switched, so dates and times read in that language and the host translates the rest.
 */
export async function makeLanguageCard(eventId: unknown, designId: unknown, language: unknown): Promise<Result> {
  const { event } = await access(eventId);
  const did = id.safeParse(designId);
  const lang = otherLanguage.safeParse(language);
  if (!did.success || !lang.success || !eventLanguages(event).includes(lang.data)) return fail("invalid");
  const row = await db.design.findFirst({ where: { id: did.data, eventId: event.id, format: "card" }, include: { template: { select: { key: true } } } });
  if (!row) return fail("notFound");
  const sibling = row.template
    ? await db.template.findFirst({ where: { key: siblingTemplateKey(row.template.key, lang.data), isActive: true, NOT: { id: row.templateId ?? "" } } })
    : null;
  let doc: DesignDoc;
  if (sibling) {
    const page = designSchema.parse(sibling.design);
    if (skipsAuspicious(event.type, event.ceremony)) page.elements = page.elements.filter((el) => el.type !== "text" || !el.text.includes("{{nekath}}"));
    doc = branded({ version: 2, pages: [page] }, event.brandKit);
  } else {
    const source = designDocSchema.parse(row.design);
    doc = { ...source, pages: source.pages.map((p) => ({ ...p, language: lang.data })) };
  }
  const main = await findCardDesign(event); // before the copy exists: the copy must not become the main card
  if (main && main.id !== event.cardDesignId) await db.event.update({ where: { id: event.id }, data: { cardDesignId: main.id } });
  const created = await db.design.create({
    data: { eventId: event.id, templateId: sibling?.id ?? row.templateId, format: "card", name: [row.name, lang.data.toUpperCase()].filter(Boolean).join(" · "), design: doc },
    select: { id: true },
  });
  await saveLanguageCard({ ...event, cardDesignId: main?.id ?? event.cardDesignId }, lang.data, created.id);
  redirect(editorUrl(event.id, created.id));
}

export type VersionInfo = { id: string; at: string };
const versionList = async (designId: string): Promise<VersionInfo[]> =>
  (await db.designVersion.findMany({ where: { designId }, orderBy: { createdAt: "desc" }, take: MAX_VERSIONS, select: { id: true, updatedAt: true } })).map(
    (v) => ({ id: v.id, at: v.updatedAt.toISOString() }),
  );

/**
 * Autosave: stores the document and keeps a version history (one version per minute of editing, last 20 kept).
 * `revision` is the one the editor loaded or last saved: if the design changed since (another tab, a co-host,
 * a brand-kit restyle), nothing is written and the editor is told to reload instead of overwriting that work.
 * Returns the new revision and the version list so the history panel stays current.
 */
export async function saveDesign(
  eventId: unknown,
  designId: unknown,
  input: unknown,
  revision: unknown,
): Promise<Result<{ versions: VersionInfo[]; revision: number }>> {
  const { event } = await access(eventId);
  const did = id.safeParse(designId);
  const parsed = designDocSchema.safeParse(input);
  const rev = z.number().int().min(0).safeParse(revision);
  if (!did.success) return invalid(did.error);
  if (!parsed.success) return invalid(parsed.error);
  if (!rev.success) return invalid(rev.error);
  const row = await db.design.findFirst({ where: { id: did.data, eventId: event.id }, select: { id: true, format: true } });
  if (!row) return fail("notFound");
  const doc = parsed.data;

  const last = await db.designVersion.findFirst({ where: { designId: row.id }, orderBy: { createdAt: "desc" }, select: { id: true, createdAt: true } });
  const saved = await db.$transaction(async (tx) => {
    const { count } = await tx.design.updateMany({ where: { id: row.id, revision: rev.data }, data: { design: doc, revision: { increment: 1 } } });
    if (count === 0) return false;
    if (last && Date.now() - last.createdAt.getTime() < VERSION_GAP_MS) await tx.designVersion.update({ where: { id: last.id }, data: { design: doc } });
    else await tx.designVersion.create({ data: { designId: row.id, design: doc } });
    return true;
  });
  if (!saved) return fail("conflict");
  const stale = await db.designVersion.findMany({ where: { designId: row.id }, orderBy: { createdAt: "desc" }, skip: MAX_VERSIONS, select: { id: true } });
  if (stale.length) await db.designVersion.deleteMany({ where: { id: { in: stale.map((v) => v.id) } } });

  if (row.format === "card") {
    updateTag(eventTag(event.id));
    // Warm the PNG used for link previews so the first WhatsApp share doesn't wait on a render.
    if (storageConfigured()) {
      after(async () => {
        const loaded = await loadEventDesign(event);
        if (loaded) await getRender(loaded.row, loaded.data, "png", event.slug);
      });
    }
  }
  return ok({ versions: await versionList(row.id), revision: rev.data + 1 });
}

/** A saved version's document, for "restore" (the editor loads it and autosaves it as a new change). */
export async function getVersion(eventId: unknown, designId: unknown, versionId: unknown): Promise<Result<{ doc: DesignDoc }>> {
  const { event } = await access(eventId);
  const ids = z.tuple([id, id]).safeParse([designId, versionId]);
  if (!ids.success) return invalid(ids.error);
  const v = await db.designVersion.findFirst({ where: { id: ids.data[1], designId: ids.data[0], parent: { eventId: event.id } } });
  if (!v) return fail("notFound");
  return ok({ doc: designDocSchema.parse(v.design) });
}

/** Copies a design into another format, reflowing every page; opens the copy. */
export async function adaptDesign(eventId: unknown, designId: unknown, input: unknown): Promise<Result> {
  const { event } = await access(eventId);
  const did = id.safeParse(designId);
  const f = format.safeParse(input);
  if (!did.success || !f.success) return fail("invalid");
  const row = await db.design.findFirst({ where: { id: did.data, eventId: event.id } });
  if (!row) return fail("notFound");
  const created = await db.design.create({
    data: { eventId: event.id, templateId: row.templateId, format: f.data, name: row.name, design: adaptDoc(designDocSchema.parse(row.design), f.data) },
    select: { id: true },
  });
  if (f.data === "card") await makeInvitationCard(event.id, created.id);
  redirect(editorUrl(event.id, created.id));
}

export async function deleteDesign(eventId: unknown, designId: unknown): Promise<Result> {
  const { event } = await access(eventId);
  const did = id.safeParse(designId);
  if (!did.success) return invalid(did.error);
  await db.design.deleteMany({ where: { id: did.data, eventId: event.id } });
  updateTag(eventTag(event.id));
  redirect(`/dashboard/events/${event.id}/design`);
}

/** Saves the event's brand kit and restyles every design with it (the open editor applies it to its own copy). */
export async function saveBrandKit(eventId: unknown, input: unknown, exceptDesignId?: unknown): Promise<Result> {
  const { event } = await access(eventId);
  const kit = brandKitSchema.safeParse(input);
  if (!kit.success) return invalid(kit.error);
  const rows = await db.design.findMany({ where: { eventId: event.id, ...(typeof exceptDesignId === "string" && { id: { not: exceptDesignId } }) } });
  await db.$transaction([
    db.event.update({ where: { id: event.id }, data: { brandKit: kit.data } }),
    ...rows.map((r) =>
      db.design.update({ where: { id: r.id }, data: { design: applyBrandKit(designDocSchema.parse(r.design), kit.data), revision: { increment: 1 } } }),
    ),
  ]);
  updateTag(eventTag(event.id));
  return ok();
}

// ─── Images ─────────────────────────────────────────────────────────

/** Cuts out the background of an uploaded image (remove.bg) and stores the PNG next to it; returns its URL. */
export async function removeBackground(eventId: unknown, src: unknown): Promise<Result<{ url: string }>> {
  const { event } = await access(eventId);
  if (!bgRemovalEnabled()) return fail("featureOff");
  const url = z.url({ protocol: /^https$/ }).max(2000).safeParse(src);
  // Only our own uploads: never make the API fetch arbitrary URLs on our behalf.
  if (!url.success || new URL(url.data).host !== publicHost()) return fail("invalid");

  const res = await fetch("https://api.remove.bg/v1.0/removebg", {
    method: "POST",
    headers: { "x-api-key": process.env.REMOVE_BG_API_KEY!, "content-type": "application/json", accept: "image/png" },
    body: JSON.stringify({ image_url: url.data, size: "auto", format: "png" }),
  });
  if (!res.ok) return fail("bgRemovalFailed");
  const key = `events/${event.id}/media/${randomUUID()}-cutout.png`;
  await putObject(key, Buffer.from(await res.arrayBuffer()), "image/png");
  return ok({ url: publicUrl(key) });
}

// Images for designs (8 MB) and background music for the guest page (10 MB).
const UPLOAD_TYPES = {
  "image/jpeg": { ext: "jpg", max: 8 * 1024 * 1024 },
  "image/png": { ext: "png", max: 8 * 1024 * 1024 },
  "image/webp": { ext: "webp", max: 8 * 1024 * 1024 },
  "audio/mpeg": { ext: "mp3", max: 10 * 1024 * 1024 },
  "audio/mp4": { ext: "m4a", max: 10 * 1024 * 1024 },
} as const;
type UploadType = keyof typeof UPLOAD_TYPES;
const uploadSchema = z
  .object({
    kind: z.enum(["image", "audio"]),
    contentType: z.string(),
    size: z.number().int().min(1),
  })
  .superRefine((u, ctx) => {
    const type = UPLOAD_TYPES[u.contentType as UploadType];
    if (!type || !u.contentType.startsWith(`${u.kind}/`)) {
      ctx.addIssue({ code: "custom", path: ["contentType"], message: u.kind === "image" ? "imageType" : "audioType" });
    } else if (u.size > type.max) ctx.addIssue({ code: "custom", path: ["size"], message: "fileTooLarge" });
  });

/** Presigned R2 upload (design image or page music); the client PUTs the file, then uses `url`. */
export async function createUpload(eventId: unknown, input: unknown): Promise<Result<{ uploadUrl: string; url: string }>> {
  const { event, userId } = await access(eventId);
  const parsed = uploadSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const local = !storageConfigured() && localUploadsEnabled();
  if (!storageConfigured() && !local) return fail("storageUnavailable");
  const { contentType, size } = parsed.data;
  const key = `events/${event.id}/media/${randomUUID()}.${UPLOAD_TYPES[contentType as UploadType].ext}`;
  // shortcut: the Media row is written before the upload, so a failed upload leaves an orphan row; add cleanup with the photo album.
  await db.media.create({ data: { eventId: event.id, uploadedById: userId, storageKey: key, mimeType: contentType, size } });
  if (local) return ok({ uploadUrl: signLocalUpload(key, contentType, size), url: localPath(key) });
  return ok({ uploadUrl: await presignUpload(key, contentType, size), url: publicUrl(key) });
}
