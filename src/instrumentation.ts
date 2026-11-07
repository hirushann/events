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
    await prototypeDailyTick().catch((e) => console.error("[prototype] daily tick failed", e));
  };
  setTimeout(tick, 60_000);
  g.__prototypeDaily = setInterval(tick, 60 * 60_000);
}
