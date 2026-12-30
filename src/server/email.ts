import "server-only";
import en from "@/i18n/messages/en.json";
import { BRAND } from "@/lib/brand";

export type Email = { to: string; subject: string; text: string; html: string };

/** EMAIL_LOG_ONLY=1 or true: print emails instead of sending them, even in a production build (local `next start`). */
export const emailLogOnly = () => ["1", "true"].includes((process.env.EMAIL_LOG_ONLY ?? "").toLowerCase());

/**
 * Sends one email through Resend's HTTP API and returns its id. Throws on failure so callers can record it.
 * Without RESEND_API_KEY the email is printed to the server log instead: in dev, or in a local production build
 * started with EMAIL_LOG_ONLY=1 (or true). A real production server without a key fails loudly.
 */
export async function sendEmail(email: Email): Promise<{ id: string }> {
  const key = process.env.RESEND_API_KEY;
  if (!key) {
    if (process.env.NODE_ENV === "production" && !emailLogOnly()) throw new Error("RESEND_API_KEY is not set");
    console.info(`[email:dev] to=${email.to} subject=${JSON.stringify(email.subject)}\n${email.text}`);
    return { id: `dev-${Date.now()}` };
  }
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
    body: JSON.stringify({ from: process.env.EMAIL_FROM, to: [email.to], subject: email.subject, text: email.text, html: email.html }),
  });
  const body = (await res.json().catch(() => ({}))) as { id?: string; message?: string };
  if (!res.ok || !body.id) throw new Error(`Resend ${res.status}: ${body.message ?? "no id"}`);
  return { id: body.id };
}

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

/**
 * Minimal HTML version of a plain-text email: paragraphs, plus one button link. Hosts see our name on top (text, since
 * many mail apps block pictures) and the pink button; to a guest the email is from the hosts, so it carries no brand.
 */
export function simpleHtml(lang: string, paragraphs: string[], button?: { label: string; href: string }, to: "host" | "guest" = "host") {
  const name = to === "host" ? `<p style="font-size:20px;font-weight:700;margin:0 0 24px">${esc(en.app.name)}</p>\n` : "";
  return `<!doctype html><html lang="${lang}"><body style="font-family:system-ui,sans-serif;color:${BRAND.plum};line-height:1.5;max-width:560px;margin:0 auto;padding:16px">
${name}${paragraphs.map((p) => `<p>${esc(p).replace(/\n/g, "<br>")}</p>`).join("\n")}
${button ? `<p><a href="${esc(button.href)}" style="display:inline-block;background:${to === "host" ? BRAND.nelum : BRAND.plum};color:#ffffff;font-weight:600;padding:12px 22px;border-radius:18px;text-decoration:none">${esc(button.label)}</a></p>` : ""}
</body></html>`;
}
