import "server-only";
import { createHash } from "node:crypto";
import { ERROR_KEEP_DAYS, errorEntry, isControlFlow, type ErrorInfo } from "@/lib/error-log";
import { db } from "./db";

/**
 * Keeps an error for the admin's log (Admin → Error log). The same error again only raises its count. Never throws:
 * if the log itself can't be written (the database is down, say) the error is still in the server's console.
 */
export async function recordError(err: unknown, info: ErrorInfo): Promise<void> {
  try {
    if (isControlFlow(err)) return;
    const { key, ...row } = errorEntry(err, info);
    const fingerprint = createHash("sha256").update(key).digest("hex");
    const now = new Date();
    const saved = await db.errorLog.upsert({
      where: { fingerprint },
      create: { ...row, fingerprint },
      update: { count: { increment: 1 }, lastSeenAt: now, stack: row.stack, path: row.path, method: row.method, digest: row.digest },
      select: { count: true },
    });
    // A new kind of error is rare; that is the moment to drop the ones nobody has seen for a long time.
    if (saved.count === 1) await db.errorLog.deleteMany({ where: { lastSeenAt: { lt: new Date(now.getTime() - ERROR_KEEP_DAYS * 86_400_000) } } });
  } catch (e) {
    console.error("[error-log] could not record an error", e);
  }
}

/** For a `catch` that carries on: prints the error as before, and keeps it for the admin. `label` says what failed. */
export async function reportError(label: string, err: unknown): Promise<void> {
  console.error(label, err);
  await recordError(err, { source: "TASK", place: label });
}
