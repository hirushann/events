"use server";

import { randomBytes } from "node:crypto";
import { refresh, updateTag } from "next/cache";
import { z } from "zod";
import { fail, invalid, ok, type Result } from "@/lib/result";
import { toMsisdn } from "@/lib/messaging";
import { isPaidPlan, planFits, PLANS } from "@/lib/plans";
import { isAdminEmail, requirePlatformAdmin } from "@/server/admin";
import { saveChannel, smsConfigSchema, smsSecretsSchema, whatsappAccount, whatsappConfigSchema, whatsappSecretsSchema } from "@/server/channels";
import { db } from "@/server/db";
import { eventTag } from "@/server/guest";
import { smsProvider } from "@/server/sms";
import { checkConnection } from "@/server/whatsapp";
import { couponSchema, endOfDay } from "@/lib/coupons";
import { plansSchema, supportSchema, type SettingKey } from "@/lib/settings";
import { planInfo, SETTINGS_TAG } from "@/server/settings";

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

const id = z.string().trim().min(1).max(40);

/**
 * Support: put an event on any plan, up or down, without a payment (a gift, a bank transfer, or taking a plan back
 * after a refund). No Payment row is written: nothing was paid through the site. A paid plan must still fit the
 * event's households.
 */
export async function setEventPlan(eventId: unknown, plan: unknown): Promise<Result> {
  const adminId = await requirePlatformAdmin();
  const p = z.object({ eventId: id, plan: z.enum(PLANS) }).safeParse({ eventId, plan });
  if (!p.success) return invalid(p.error);
  const event = await db.event.findFirst({ where: { id: p.data.eventId, deletedAt: null }, select: { plan: true, _count: { select: { households: { where: { deletedAt: null } } } } } });
  if (!event) return fail("notFound");
  if (isPaidPlan(p.data.plan) && !planFits(p.data.plan, event._count.households, await planInfo())) return fail("planTooSmall");
  await db.event.update({ where: { id: p.data.eventId }, data: { plan: p.data.plan } });
  console.info(`[admin] ${adminId} moved event ${p.data.eventId} from ${event.plan} to ${p.data.plan}`);
  updateTag(eventTag(p.data.eventId)); // the guest page's "Made with" line depends on the plan
  refresh();
  return ok();
}

/**
 * Support: stop an account signing in (it is signed out everywhere at its next request), or let it back in. Its
 * events and guest pages stay as they are. Accounts on the admin list can't be disabled, which also covers yourself.
 */
export async function setUserDisabled(userId: unknown, disabled: unknown): Promise<Result> {
  const adminId = await requirePlatformAdmin();
  const p = z.object({ userId: id, disabled: z.boolean() }).safeParse({ userId, disabled });
  if (!p.success) return invalid(p.error);
  const user = await db.user.findFirst({ where: { id: p.data.userId, deletedAt: null }, select: { email: true } });
  if (!user) return fail("notFound");
  if (p.data.disabled && isAdminEmail(user.email)) return fail("adminAccount");
  await db.user.update({ where: { id: p.data.userId }, data: { disabledAt: p.data.disabled ? new Date() : null } });
  console.info(`[admin] ${adminId} ${p.data.disabled ? "disabled" : "enabled"} account ${p.data.userId}`);
  refresh();
  return ok();
}

async function saveSetting(key: SettingKey, value: object, adminId: string) {
  await db.setting.upsert({ where: { key }, update: { value }, create: { key, value } });
  console.info(`[admin] ${adminId} changed setting ${key}: ${JSON.stringify(value)}`);
  updateTag(SETTINGS_TAG); // the pricing section, checkout, limits and the footer read the cached settings
  refresh();
}

/**
 * Prices (LKR is what checkout charges; USD is shown on the home page) and household limits for the paid plans.
 * Takes effect at once: new checkouts use the new price, and an upgrade costs the difference between the new prices.
 * Payments already made are not touched.
 */
export async function savePlans(input: unknown): Promise<Result> {
  const adminId = await requirePlatformAdmin();
  const parsed = plansSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  await saveSetting("plans", parsed.data, adminId);
  return ok();
}

const siteSchema = z.object({ support: supportSchema, signupsOpen: z.boolean() });

/** Support contact (footer, help menu, payment problems) and whether new accounts can be created. */
export async function saveSite(input: unknown): Promise<Result> {
  const adminId = await requirePlatformAdmin();
  const parsed = siteSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  await saveSetting("support", parsed.data.support, adminId);
  await saveSetting("signups", { open: parsed.data.signupsOpen }, adminId);
  return ok();
}

/** Show or hide a template in the gallery and on the home page. Cards already made from it are not affected. */
export async function setTemplateActive(templateId: unknown, active: unknown): Promise<Result> {
  const adminId = await requirePlatformAdmin();
  const p = z.object({ templateId: id, active: z.boolean() }).safeParse({ templateId, active });
  if (!p.success) return invalid(p.error);
  const { count } = await db.template.updateMany({ where: { id: p.data.templateId }, data: { isActive: p.data.active } });
  if (!count) return fail("notFound");
  console.info(`[admin] ${adminId} ${p.data.active ? "showed" : "hid"} template ${p.data.templateId}`);
  refresh();
  return ok();
}

/** Makes a coupon hosts can enter at checkout. The code must be new: a used code keeps its history. */
export async function createCoupon(input: unknown): Promise<Result> {
  const adminId = await requirePlatformAdmin();
  const parsed = couponSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const { expires, ...coupon } = parsed.data;
  if (await db.coupon.findUnique({ where: { code: coupon.code }, select: { id: true } })) return fail("couponTaken", "code");
  await db.coupon.create({ data: { ...coupon, expiresAt: expires ? endOfDay(expires) : null } });
  console.info(`[admin] ${adminId} created coupon ${coupon.code}: ${coupon.kind} ${coupon.value}`);
  refresh();
  return ok();
}

/** Switch a coupon off (it stops working at once; checkouts already paid keep their discount) or back on. */
export async function setCouponActive(couponId: unknown, active: unknown): Promise<Result> {
  const adminId = await requirePlatformAdmin();
  const p = z.object({ couponId: id, active: z.boolean() }).safeParse({ couponId, active });
  if (!p.success) return invalid(p.error);
  const { count } = await db.coupon.updateMany({ where: { id: p.data.couponId }, data: { isActive: p.data.active } });
  if (!count) return fail("notFound");
  console.info(`[admin] ${adminId} switched coupon ${p.data.couponId} ${p.data.active ? "on" : "off"}`);
  refresh();
  return ok();
}

/** Takes one entry out of the error log (it comes back, counted from one, if the error happens again). */
export async function removeError(errorId: unknown): Promise<Result> {
  await requirePlatformAdmin();
  const p = id.safeParse(errorId);
  if (!p.success) return invalid(p.error);
  const { count } = await db.errorLog.deleteMany({ where: { id: p.data } });
  if (!count) return fail("notFound");
  refresh();
  return ok();
}

/** Empties the error log. New errors are still recorded. */
export async function clearErrors(): Promise<Result> {
  const adminId = await requirePlatformAdmin();
  const { count } = await db.errorLog.deleteMany({});
  console.info(`[admin] ${adminId} cleared the error log (${count})`);
  refresh();
  return ok();
}
