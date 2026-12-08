import "server-only";
import { headers } from "next/headers";

// shortcut: fixed-window counters in this process's memory, so limits are per server instance and reset on deploy;
// move to Redis/Upstash (same function signature) when running more than one instance.
const hits = new Map<string, { count: number; resetAt: number }>();

/** True if this call is allowed: at most `limit` calls per `windowMs` for `key`. */
export function rateLimit(key: string, limit: number, windowMs: number, now = Date.now()): boolean {
  const hit = hits.get(key);
  if (!hit || hit.resetAt <= now) {
    if (hits.size > 10_000) for (const [k, v] of hits) if (v.resetAt <= now) hits.delete(k);
    hits.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  hit.count++;
  return hit.count <= limit;
}

/**
 * Client IP for rate limits. X-Real-IP (set by our own proxy) first, else the LAST X-Forwarded-For entry: that is
 * the address the nearest proxy saw. The first entry is whatever the client sent, so a random value per request
 * would reset every limit.
 */
export function ipFromHeaders(h: Headers | undefined): string {
  return h?.get("x-real-ip")?.trim() || h?.get("x-forwarded-for")?.split(",").at(-1)?.trim() || "unknown";
}

export async function clientIp(): Promise<string> {
  return ipFromHeaders(await headers());
}
