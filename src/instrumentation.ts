import type { Instrumentation } from "next";

// Runs once when the server starts. In prototype mode there's no Inngest, so the daily reminder/summary job runs on
// an hourly in-process timer instead (fine for one local server; production uses the Inngest cron).
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { prototypeMode } = await import("./lib/flags");
  if (!prototypeMode()) return;
  const g = globalThis as { __prototypeDaily?: NodeJS.Timeout };
  if (g.__prototypeDaily) return; // dev reloads can call register again
  const tick = async () => {
    const { prototypeDailyTick } = await import("./server/reminders");
    await prototypeDailyTick().catch(async (e) => (await import("./server/error-log")).reportError("[prototype] daily tick failed", e));
  };
  setTimeout(tick, 60_000);
  g.__prototypeDaily = setInterval(tick, 60 * 60_000);
}

// Every error the server catches while rendering a page, running an action or answering a route goes to the admin's
// error log (Admin → Error log). Next has already printed it; this only keeps it.
export const onRequestError: Instrumentation.onRequestError = async (err, request, context) => {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const [{ recordError }, { sourceOf }] = await Promise.all([import("./server/error-log"), import("./lib/error-log")]);
  await recordError(err, { source: sourceOf(context.routeType), place: context.routePath, path: request.path, method: request.method });
};
