import { notFound, redirect } from "next/navigation";
import { resolveShortLink } from "@/server/messaging";

// GET /i/<token>[/map/<functionId>] — short links in WhatsApp/SMS messages (the WhatsApp template's URL button is
// <APP_URL>/i/{{1}}). Redirects to the household's personal page or a function's map.
export async function GET(_req: Request, { params }: RouteContext<"/i/[...parts]">) {
  const [token, ...rest] = (await params).parts;
  const target = await resolveShortLink(token, rest);
  if (!target) notFound();
  redirect(target);
}
