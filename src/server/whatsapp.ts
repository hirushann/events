import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import type { WhatsAppAccount } from "./channels";

// WhatsApp Business Cloud API (Graph API). Only what we use: template sends, free-form replies inside the
// 24-hour window, a connection check, and webhook signature verification.

const GRAPH = () => (process.env.WHATSAPP_GRAPH_URL ?? "https://graph.facebook.com").replace(/\/+$/, "");

export class WhatsAppError extends Error {
  constructor(
    message: string,
    readonly code?: number,
  ) {
    super(message);
  }
}

// Errors where the number simply can't get WhatsApp messages: worth falling back to SMS.
// 131026 undeliverable (not on WhatsApp / old app), 131030 not in allowed list (test numbers), 131049 marketing limits.
export const UNREACHABLE_CODES = new Set([131026, 131030, 131049]);

async function graph<T>(account: WhatsAppAccount, path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${GRAPH()}/${account.graphVersion}/${path}`, {
    ...init,
    headers: { authorization: `Bearer ${account.accessToken}`, "content-type": "application/json", ...init?.headers },
  });
  const body = (await res.json().catch(() => ({}))) as T & { error?: { message?: string; code?: number } };
  if (!res.ok || body.error) throw new WhatsAppError(body.error?.message ?? `Graph ${res.status}`, body.error?.code);
  return body;
}

export type TemplateComponent =
  | { type: "header"; parameters: { type: "image"; image: { link: string } }[] }
  | { type: "body"; parameters: { type: "text"; text: string }[] }
  | { type: "button"; sub_type: "quick_reply"; index: string; parameters: { type: "payload"; payload: string }[] }
  | { type: "button"; sub_type: "url"; index: string; parameters: { type: "text"; text: string }[] };

/** Sends an approved template; returns the WhatsApp message id (wamid) used by status webhooks. */
export async function sendTemplate(account: WhatsAppAccount, to: string, name: string, language: string, components: TemplateComponent[]) {
  const res = await graph<{ messages?: { id: string }[] }>(account, `${account.phoneNumberId}/messages`, {
    method: "POST",
    body: JSON.stringify({ messaging_product: "whatsapp", to, type: "template", template: { name, language: { code: language }, components } }),
  });
  const id = res.messages?.[0]?.id;
  if (!id) throw new WhatsAppError("No message id in response");
  return id;
}

/** Free-form text; only allowed within 24 hours of the guest's last message to us. */
export async function sendText(account: WhatsAppAccount, to: string, body: string) {
  const res = await graph<{ messages?: { id: string }[] }>(account, `${account.phoneNumberId}/messages`, {
    method: "POST",
    body: JSON.stringify({ messaging_product: "whatsapp", to, type: "text", text: { body, preview_url: true } }),
  });
  return res.messages?.[0]?.id ?? "";
}

/** The number's display name and phone, proving the token and phone number id work together. */
export const checkConnection = (account: WhatsAppAccount) =>
  graph<{ display_phone_number?: string; verified_name?: string }>(account, `${account.phoneNumberId}?fields=display_phone_number,verified_name`);

/** Meta signs webhook bodies with the app secret: X-Hub-Signature-256: sha256=<hex>. */
export function validSignature(rawBody: string, header: string | null, appSecret: string) {
  if (!header?.startsWith("sha256=")) return false;
  const expected = createHmac("sha256", appSecret).update(rawBody).digest("hex");
  const given = header.slice(7);
  return given.length === expected.length && timingSafeEqual(Buffer.from(given), Buffer.from(expected));
}
