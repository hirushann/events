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

/** Client IP from the proxy headers (first hop of X-Forwarded-For); "unknown" when absent. */
export async function clientIp(): Promise<string> {
  const h = await headers();
  return h.get("x-forwarded-for")?.split(",")[0].trim() || h.get("x-real-ip") || "unknown";
}
