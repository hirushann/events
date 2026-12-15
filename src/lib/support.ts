import { whatsappNumber } from "./guest-page";

/**
 * Where hosts reach the people behind the site, from SUPPORT_WHATSAPP (a phone number) and SUPPORT_EMAIL.
 * Each shows in the footer only once it is set; nothing is shown for a value that is not a number or an address.
 */
export function supportContact(env: Record<string, string | undefined> = process.env) {
  const phone = env.SUPPORT_WHATSAPP?.trim() ?? "";
  const email = env.SUPPORT_EMAIL?.trim() ?? "";
  const digits = /^\+?[0-9 ()-]{6,20}$/.test(phone) ? whatsappNumber(phone) : "";
  return {
    whatsapp: digits ? { href: `https://wa.me/${digits}`, label: phone } : null,
    email: /^[^\s@<>"']+@[^\s@<>"']+\.[^\s@<>"']+$/.test(email) ? { href: `mailto:${email}`, label: email } : null,
  };
}
