import { prototypeMode } from "@/lib/flags";
import { whatsappAccount } from "@/server/channels";
import { inngest, WHATSAPP_WEBHOOK } from "@/server/jobs";
import { validSignature } from "@/server/whatsapp";

// WhatsApp Cloud API webhook. Callback URL: <APP_URL>/api/whatsapp/webhook, fields: messages.
// GET: Meta's subscription check. POST: signed status updates and guest replies, handed to the job runner so we
// answer Meta within its timeout and failures are retried.

const off = () => new Response("Not found", { status: 404 });

export async function GET(req: Request) {
  if (prototypeMode()) return off();
  const q = new URL(req.url).searchParams;
  const account = await whatsappAccount();
  if (q.get("hub.mode") === "subscribe" && account && q.get("hub.verify_token") === account.verifyToken) {
    return new Response(q.get("hub.challenge") ?? "", { status: 200 });
  }
  return new Response("Forbidden", { status: 403 });
}

export async function POST(req: Request) {
  if (prototypeMode()) return off();
  const raw = await req.text();
  const account = await whatsappAccount();
  if (!account || !validSignature(raw, req.headers.get("x-hub-signature-256"), account.appSecret)) {
    return new Response("Invalid signature", { status: 401 });
  }
  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return new Response("Bad JSON", { status: 400 });
  }
  await inngest.send({ name: WHATSAPP_WEBHOOK, data: { body } });
  return new Response("OK");
}
