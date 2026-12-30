import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { readSettings } from "@/lib/settings";
import { supportContact } from "@/lib/support";
import { db } from "./db";

export const SETTINGS_TAG = "settings";

/** What a platform admin has set (plan prices and limits, support contact, sign-ups), cached until they change it. */
export async function getSettings() {
  "use cache";
  cacheTag(SETTINGS_TAG);
  cacheLife("max");
  return readSettings(await db.setting.findMany({ select: { key: true, value: true } }));
}

/** The live plan prices and household limits: pass to `householdLimit`, `hasRoom`, `planFits`, `upgradePrice`. */
export const planInfo = async () => (await getSettings()).plans;

/** Where hosts reach support: what the admin set, else the SUPPORT_* environment values. */
export async function support() {
  const set = (await getSettings()).support;
  return supportContact(set ? { SUPPORT_WHATSAPP: set.whatsapp, SUPPORT_EMAIL: set.email } : process.env);
}
