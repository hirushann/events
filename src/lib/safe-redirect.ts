// Only same-origin paths. Browsers drop tabs and newlines from URLs and treat "\" like "/", so "/\t/evil.com",
// "//evil.com" and "/\evil.com" all leave the site: resolve the path against a dummy origin and keep it only if the
// origin is unchanged.
const BASE = "http://same.invalid";

export function safeRedirect(value: unknown, fallback = "/dashboard/events"): string {
  if (typeof value !== "string" || !value.startsWith("/") || value.length > 2000) return fallback;
  if (/[\u0000-\u001f\u007f\\]/.test(value) || /^\/\//.test(value)) return fallback;
  try {
    const url = new URL(value, BASE);
    if (url.origin !== BASE) return fallback;
    return url.pathname + url.search + url.hash;
  } catch {
    return fallback;
  }
}
