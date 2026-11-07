import { NextResponse, type NextRequest } from "next/server";
import { parseGuestPath } from "@/lib/guest-page";
import { guestRouteExists } from "@/server/guest-routes";

// Dashboard: optimistic session-cookie check only; the dashboard layout verifies the session for real.
const SESSION_COOKIES = ["authjs.session-token", "__Secure-authjs.session-token"];

// Guest pages: answer unknown events and languages with a real 404 before the page streams (see guest-routes.ts).
async function guestPage(req: NextRequest) {
  if (req.method !== "GET" && req.method !== "HEAD") return NextResponse.next(); // server actions POST here
  const parsed = parseGuestPath(req.nextUrl.pathname);
  if (parsed === "other") return NextResponse.next();
  if (parsed !== "invalid" && (await guestRouteExists(parsed.slug, parsed.lang))) return NextResponse.next();
  // Render the guest not-found page (src/app/e/not-found.tsx) with a 404 status.
  return NextResponse.rewrite(new URL("/e/__not-found__", req.url), { status: 404 });
}

export default async function proxy(req: NextRequest) {
  if (req.nextUrl.pathname.startsWith("/e/")) return guestPage(req);
  if (SESSION_COOKIES.some((name) => req.cookies.has(name))) return NextResponse.next();
  const login = new URL("/login", req.url);
  login.searchParams.set("callbackUrl", req.nextUrl.pathname + req.nextUrl.search);
  return NextResponse.redirect(login);
}

export const config = { matcher: ["/dashboard/:path*", "/e/:path*"] };
