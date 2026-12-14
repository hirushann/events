/**
 * The site's public base URL, without a trailing slash: what share links, QR codes, emails and webhooks are built
 * from. Read `APP_URL` at run time. `NEXT_PUBLIC_APP_URL` is only a fallback: Next.js fixes NEXT_PUBLIC_ values
 * into the bundle when it builds, so a build made without it would hand out localhost links for good.
 */
export function appUrl(): string {
  const url = process.env.APP_URL || process.env.NEXT_PUBLIC_APP_URL;
  if (!url && process.env.NODE_ENV === "production" && !warned) {
    warned = true;
    console.error("APP_URL is not set: links, QR codes and emails will point at http://localhost:3000.");
  }
  return (url || "http://localhost:3000").replace(/\/+$/, "");
}
let warned = false;
