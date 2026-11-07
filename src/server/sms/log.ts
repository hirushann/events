import "server-only";
import type { SmsProvider } from ".";

/** Development provider: prints the SMS to the server log instead of sending it. */
export const logSms = (): SmsProvider => ({
  name: "log",
  async send(to, text) {
    console.info(`[sms:log] to=${to}\n${text}`);
    return { id: `log-${Date.now()}` };
  },
});
