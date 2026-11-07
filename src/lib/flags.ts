// Boolean env flags: "1" or "true" (any case) turns them on.
export const flag = (value: string | undefined) => ["1", "true"].includes((value ?? "").trim().toLowerCase());

/**
 * PROTOTYPE_MODE: run with zero external services. Uploads go to a local folder, WhatsApp/SMS/credits are hidden,
 * reminders are email-only (logged without Resend) on an in-process timer instead of Inngest, and the host
 * dashboard is English-only. Feature code stays; it's just switched off or falls back.
 */
export const prototypeMode = () => flag(process.env.PROTOTYPE_MODE);
