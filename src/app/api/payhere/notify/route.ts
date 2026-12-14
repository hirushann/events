import { revalidateTag } from "next/cache";
import { applyPayhereNotification } from "@/server/billing";
import { eventTag } from "@/server/guest";
import { payhereConfig, verifyNotification, type PayhereNotification } from "@/server/payhere";

// PayHere's server-to-server payment notification (notify_url). The only place a payment becomes PAID.
export async function POST(req: Request) {
  const config = payhereConfig();
  if (!config) return new Response("Payments are not configured", { status: 503 });
  const form = await req.formData().catch(() => null);
  const field = (name: string) => {
    const value = form?.get(name);
    return typeof value === "string" ? value : "";
  };
  const notification: PayhereNotification = {
    merchant_id: field("merchant_id"),
    order_id: field("order_id"),
    payment_id: field("payment_id"),
    payhere_amount: field("payhere_amount"),
    payhere_currency: field("payhere_currency"),
    status_code: field("status_code"),
    md5sig: field("md5sig"),
  };
  if (!verifyNotification(notification, config.merchantId, config.secret)) return new Response("Bad signature", { status: 400 });

  const changed = await applyPayhereNotification(notification);
  // A paid plan removes the "Made with" line from the guest page. (updateTag is for Server Actions only.)
  if (changed) revalidateTag(eventTag(changed.eventId), { expire: 0 });
  return new Response("OK");
}
