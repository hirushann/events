// Only same-origin paths; "//evil.com" and "/\evil.com" are protocol-relative in browsers.
export function safeRedirect(value: unknown, fallback = "/dashboard/events"): string {
  if (typeof value !== "string" || !value.startsWith("/") || /^\/[/\\]/.test(value)) return fallback;
  return value;
}
