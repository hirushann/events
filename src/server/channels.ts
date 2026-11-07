import "server-only";
import { z } from "zod";
import { db } from "./db";
import { decryptJson, encryptJson } from "./secrets";

// Sending channels and their credentials. Platform-level accounts only for now (scope "platform"); per-host
// numbers will use scope = eventId with the same shapes.

const code = z.string().trim().regex(/^[a-z]{2,3}(_[A-Z]{2})?$/, "invalid");
const templateName = z.string().trim().regex(/^[a-z0-9_]{1,512}$/, "invalid");

export const whatsappConfigSchema = z.object({
  phoneNumberId: z.string().trim().regex(/^\d{5,30}$/, "invalid"),
  wabaId: z.string().trim().regex(/^\d{5,30}$/, "invalid"),
  graphVersion: z.string().trim().regex(/^v\d{2}\.\d$/, "invalid"),
  // Approved templates (see docs/whatsapp-templates.md) and the Meta language code used for each of our locales.
  templates: z.object({ invite: templateName, reminder: templateName, dayBefore: templateName }),
  languages: z.object({ en: code, si: code, ta: code }),
});
export const whatsappSecretsSchema = z.object({
  accessToken: z.string().trim().min(20, "invalid").max(1000),
  appSecret: z.string().trim().min(16, "invalid").max(200),
  verifyToken: z.string().trim().min(16, "invalid").max(200),
});
export type WhatsAppAccount = z.output<typeof whatsappConfigSchema> & z.output<typeof whatsappSecretsSchema>;

export const SMS_PROVIDERS = ["notifylk", "log"] as const;
export const smsConfigSchema = z
  .object({
    provider: z.enum(SMS_PROVIDERS),
    senderId: z.string().trim().max(11, "tooLong"), // Notify.lk sender IDs: up to 11 characters; "NotifyDEMO" for trials
    userId: z.string().trim().max(40),
  })
  .superRefine((c, ctx) => {
    if (c.provider !== "notifylk") return;
    if (!c.senderId) ctx.addIssue({ code: "custom", path: ["senderId"], message: "required" });
    if (!c.userId) ctx.addIssue({ code: "custom", path: ["userId"], message: "required" });
  });
export const smsSecretsSchema = z.object({ apiKey: z.string().trim().max(200).default("") }); // empty for the log provider
export type SmsAccount = z.output<typeof smsConfigSchema> & z.output<typeof smsSecretsSchema>;

type Kind = "whatsapp" | "sms";

async function load(kind: Kind, scope = "platform") {
  const row = await db.channelAccount.findUnique({ where: { kind_scope: { kind, scope } } });
  if (!row) return null;
  return { config: row.config, secrets: decryptJson<Record<string, unknown>>(row.secrets) };
}

export async function whatsappAccount(scope = "platform"): Promise<WhatsAppAccount | null> {
  const row = await load("whatsapp", scope);
  const config = whatsappConfigSchema.safeParse(row?.config);
  const secrets = whatsappSecretsSchema.safeParse(row?.secrets);
  return config.success && secrets.success ? { ...config.data, ...secrets.data } : null;
}

export async function smsAccount(scope = "platform"): Promise<SmsAccount | null> {
  const row = await load("sms", scope);
  const config = smsConfigSchema.safeParse(row?.config);
  const secrets = smsSecretsSchema.safeParse(row?.secrets ?? {});
  return config.success && secrets.success ? { ...config.data, ...secrets.data } : null;
}

/** Saves config and secrets; secrets left empty keep their stored value (forms never show stored secrets). */
export async function saveChannel(kind: Kind, config: object, secrets: Record<string, string>, scope = "platform") {
  const current = (await load(kind, scope))?.secrets ?? {};
  const merged = { ...current, ...Object.fromEntries(Object.entries(secrets).filter(([, v]) => v)) };
  const data = { config, secrets: encryptJson(merged) };
  await db.channelAccount.upsert({ where: { kind_scope: { kind, scope } }, create: { kind, scope, ...data }, update: data });
  return merged;
}

/** Which secrets are stored (never their values), for the admin form. */
export async function channelSummary(kind: Kind, scope = "platform") {
  const row = await load(kind, scope);
  return row ? { config: row.config as Record<string, unknown>, storedSecrets: Object.keys(row.secrets ?? {}).filter((k) => row.secrets?.[k]) } : null;
}
