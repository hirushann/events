import "server-only";
import { smsAccount, type SmsAccount } from "../channels";
import { logSms } from "./log";
import { notifyLk } from "./notify-lk";

// SMS behind one small interface so providers can be swapped (or added) without touching the send pipeline.

export type SmsProvider = {
  name: string;
  /** Sends one SMS to digits with country code (94771234567); returns the provider's message id. Throws on failure. */
  send(to: string, text: string): Promise<{ id: string }>;
};

const PROVIDERS: Record<SmsAccount["provider"], (account: SmsAccount) => SmsProvider> = {
  notifylk: notifyLk,
  log: logSms,
};

/** The configured SMS provider, or null when SMS isn't set up (then there's no fallback). */
export async function smsProvider(scope = "platform"): Promise<SmsProvider | null> {
  const account = await smsAccount(scope);
  return account ? PROVIDERS[account.provider](account) : null;
}
