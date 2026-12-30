import { notFound } from "next/navigation";
import { db } from "@/server/db";
import { cardSig, getGuestEvent } from "@/server/guest";
import { getRender } from "@/server/render";
import { reportError } from "@/server/error-log";

// GET /e/:slug/card/:hash.jpg — the invitation card for the guest page and link previews (og:image).
// The hash changes whenever the card would look different, so responses are cached forever.
export async function GET(_req: Request, { params }: RouteContext<"/e/[slug]/card/[file]">) {
  const { slug, file } = await params;
  const event = await getGuestEvent(slug);
  // Password-protected events keep their card private too. Drafts don't: the host preview needs it, and the
  // URL holds a 16-hex hash of the design that only the (preview) page reveals.
  if (!event?.card) notFound();
  // The main card, or a language's own card: whichever this hash names.
  const card = [event.card, ...Object.values(event.cards)].find((c) => file.startsWith(c.hash));
  if (!card) notFound();
  // <hash>.jpg for the public page; <hash>-<sig>.jpg (signed) for WhatsApp messages, also for password-protected events.
  const signed = file === `${card.hash}-${cardSig(event.id, card.hash)}.jpg`;
  if (!signed && (event.passwordHash || file !== `${card.hash}.jpg`)) notFound();

  // Fresh row (not the cached page data) so a render stored in R2 is reused, not redone.
  const row = await db.design.findUnique({ where: { id: card.designId } });
  if (!row) notFound();
  // A failed render (no Chromium, a timeout) is a 404, not a 500: the guest page falls back to the title card and
  // WhatsApp simply shows no picture. Not cached, so the next request tries again.
  const render = await getRender(row, card.data, "jpg").catch(async (e) => {
    await reportError("[card] render failed", e);
    return null;
  });
  if (!render) return new Response(null, { status: 404, headers: { "cache-control": "no-store" } });
  const { url, body } = render;
  const bytes = body ?? new Uint8Array(await (await fetch(url!)).arrayBuffer());

  return new Response(new Uint8Array(bytes), {
    headers: { "content-type": "image/jpeg", "cache-control": "public, max-age=31536000, immutable" },
  });
}
