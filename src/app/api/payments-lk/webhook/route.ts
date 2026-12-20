import { revalidateTag } from "next/cache";
import { applyLkPayment, expireLkPayment } from "@/server/billing";
import { eventTag } from "@/server/guest";
import { paymentsLkConfig, verifyWebhook, type LkPayment } from "@/server/paymentslk";

// payments.lk webhook (add <APP_URL>/api/payments-lk/webhook under Developers in its dashboard). With the read-back
// on the plan page, the only places a payment becomes PAID. Answers 2xx for anything genuine, handled or not, so
// payments.lk does not keep retrying events we don't use.
export async function POST(req: Request) {
  const config = paymentsLkConfig();
  if (!config) return new Response("Payments are not configured", { status: 503 });
  // The signature is over the exact bytes received: read the raw text before parsing.
  const event = verifyWebhook(await req.text(), req.headers.get("payments-signature"), config.webhookSecret);
  if (!event) return new Response("Bad signature", { status: 400 });
  if (event.mode !== config.mode) return new Response("OK");

  if (event.type === "payment.succeeded" || event.type === "payment.failed") {
    const changed = await applyLkPayment(event.data as unknown as LkPayment, config.mode);
    // A paid plan removes the "Made with" line from the guest page. (updateTag is for Server Actions only.)
    if (changed) revalidateTag(eventTag(changed.eventId), { expire: 0 });
  } else if (event.type === "refund.succeeded" && event.data.payment && typeof event.data.payment === "object") {
    // data is the refund, with its payment as it stands after the refund.
    await applyLkPayment(event.data.payment as LkPayment, config.mode);
  } else if (event.type === "checkout.expired" && typeof event.data.paymentId === "string") {
    await expireLkPayment(event.data.paymentId);
  }
  return new Response("OK");
}
