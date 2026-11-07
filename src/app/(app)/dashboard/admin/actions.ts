"use server";

import { randomBytes } from "node:crypto";
import { refresh } from "next/cache";
import { z } from "zod";
import { fail, invalid, ok, type Result } from "@/lib/result";
import { toMsisdn } from "@/lib/messaging";
import { requirePlatformAdmin } from "@/server/admin";
import { saveChannel, smsConfigSchema, smsSecretsSchema, whatsappAccount, whatsappConfigSchema, whatsappSecretsSchema } from "@/server/channels";
import { db } from "@/server/db";
import { smsProvider } from "@/server/sms";
import { checkConnection } from "@/server/whatsapp";

// Secrets may be left blank on save to keep the stored ones (the form never shows them).
const filled = (o: unknown) =>
  Object.fromEntries(Object.entries(o && typeof o === "object" ? o : {}).filter(([, v]) => typeof v === "string" && v.trim() !== ""));

export async function saveWhatsApp(input: unknown): Promise<Result> {
  await requirePlatformAdmin();
  const i = input as { config?: unknown; secrets?: Record<string, string> } | null;
  const config = whatsappConfigSchema.safeParse(i?.config);
  const secrets = whatsappSecretsSchema.partial().safeParse(filled(i?.secrets));
  if (!config.success) return invalid(config.error);
  if (!secrets.success) return invalid(secrets.error);
  const merged = await saveChannel("whatsapp", config.data, secrets.data as Record<string, string>);
  // The webhook verify token is ours to choose: generate one the first time.
  if (!merged.verifyToken) await saveChannel("whatsapp", config.data, { verifyToken: randomBytes(24).toString("base64url") });
  refresh();
  return ok();
}

/** Calls the Graph API with the stored credentials and returns the number's display name. */
export async function testWhatsApp(): Promise<Result<{ name: string; phone: string }>> {
  await requirePlatformAdmin();
  const account = await whatsappAccount();
  if (!account) return fail("notConfigured");
  try {
    const r = await checkConnection(account);
    return ok({ name: r.verified_name ?? "", phone: r.display_phone_number ?? "" });
  } catch (e) {
    return { ok: false, error: "connectionFailed", fieldErrors: { detail: String(e).slice(0, 300) } };
  }
}

export async function saveSms(input: unknown): Promise<Result> {
  await requirePlatformAdmin();
  const i = input as { config?: unknown; secrets?: Record<string, string> } | null;
  const config = smsConfigSchema.safeParse(i?.config);
  const secrets = smsSecretsSchema.partial().safeParse(filled(i?.secrets));
  if (!config.success) return invalid(config.error);
  if (!secrets.success) return invalid(secrets.error);
  await saveChannel("sms", config.data, secrets.data as Record<string, string>);
  refresh();
  return ok();
}

export async function testSms(phone: unknown): Promise<Result> {
  await requirePlatformAdmin();
  const p = z.string().trim().regex(/^\+?[0-9 ()-]{6,20}$/, "invalidPhone").safeParse(phone);
  if (!p.success) return invalid(p.error);
  const sms = await smsProvider();
  if (!sms) return fail("notConfigured");
  try {
    await sms.send(toMsisdn(p.data), "Test message from the event platform.");
    return ok();
  } catch (e) {
    return { ok: false, error: "connectionFailed", fieldErrors: { detail: String(e).slice(0, 300) } };
  }
}

/** Approve a credit top-up request: marks it paid and adds the credits, once. */
export async function decideTopUp(paymentId: unknown, approve: unknown): Promise<Result> {
  await requirePlatformAdmin();
  const input = z.object({ id: z.string().min(1).max(40), approve: z.boolean() }).safeParse({ id: paymentId, approve });
  if (!input.success) return invalid(input.error);
  const done = await db.$transaction(async (tx) => {
    const { count } = await tx.payment.updateMany({
      where: { id: input.data.id, status: "PENDING", credits: { not: null } },
      data: input.data.approve ? { status: "PAID", paidAt: new Date() } : { status: "FAILED" },
    });
    if (!count) return false;
    if (input.data.approve) {
      const p = await tx.payment.findUniqueOrThrow({ where: { id: input.data.id } });
      if (p.eventId && p.credits) await tx.event.update({ where: { id: p.eventId }, data: { messageCredits: { increment: p.credits } } });
    }
    return true;
  });
  if (!done) return fail("notFound");
  refresh();
  return ok();
}
