import "server-only";
import type { SmsAccount } from "../channels";
import type { SmsProvider } from ".";

// Notify.lk (Sri Lanka): https://developer.notify.lk/api-endpoints — GET/POST /api/v1/send.
// No delivery-report webhook, so SMS messages stay at SENT.
const BASE = () => (process.env.NOTIFYLK_URL ?? "https://app.notify.lk").replace(/\/+$/, "");

export function notifyLk(account: SmsAccount): SmsProvider {
  return {
    name: "notifylk",
    async send(to, text) {
      // Unicode (Sinhala/Tamil) needs type=unicode; it also halves the characters per SMS part.
      const unicode = /[^\x00-\x7F]/.test(text);
      const body = new URLSearchParams({ user_id: account.userId, api_key: account.apiKey, sender_id: account.senderId, to, message: text, ...(unicode && { type: "unicode" }) });
      const res = await fetch(`${BASE()}/api/v1/send`, { method: "POST", body });
      const json = (await res.json().catch(() => ({}))) as { status?: string; data?: unknown; errors?: unknown };
      if (!res.ok || json.status !== "success") throw new Error(`Notify.lk ${res.status}: ${JSON.stringify(json.errors ?? json.data ?? json)}`);
      return { id: `notifylk-${Date.now()}` }; // the API doesn't return a message id
    },
  };
}
