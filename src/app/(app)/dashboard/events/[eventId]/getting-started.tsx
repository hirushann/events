import { ArrowRight, Check } from "lucide-react";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { db } from "@/server/db";
import { paymentsEnabled } from "@/server/paymentslk";

/**
 * First-run guide on the event overview: the next step to take, big and with one button, over a stepper of
 * all four. Disappears once every step is done. Callers checked access.
 * loadSteps is shared with the slim bar the event layout shows on the other tabs.
 */
export async function loadSteps(event: { id: string; status: string; plan: string }) {
  const [functions, designs, households] = await Promise.all([
    db.function.count({ where: { eventId: event.id } }),
    db.design.count({ where: { eventId: event.id } }),
    db.household.count({ where: { eventId: event.id, deletedAt: null } }),
  ]);
  const base = `/dashboard/events/${event.id}`;
  const items = [
    { key: "functions", done: functions > 0, href: `${base}#functions-title` },
    { key: "design", done: designs > 0, href: `${base}/design` },
    { key: "guests", done: households > 0, href: `${base}/guests` },
    // Publishing opens the confirm dialog; when it needs a plan first, the step goes to the Plan page.
    { key: "publish", done: event.status === "PUBLISHED", href: paymentsEnabled() && event.plan === "FREE" ? `${base}/plan` : `${base}?publish=1` },
  ] as const;
  return { items, done: items.filter((i) => i.done).length, next: items.find((i) => !i.done), households };
}
type Steps = Awaited<ReturnType<typeof loadSteps>>;

/** The same checklist as one slim line, for the tabs other than Overview: progress and the next step. Gone when all done. */
export async function GettingStartedBar({ steps: { items, done, next } }: { steps: Steps }) {
  if (!next) return null;
  const t = await getTranslations("onboarding");
  return (
    <Link
      href={next.href}
      className="group flex flex-wrap items-center gap-x-4 gap-y-1.5 rounded-xl border bg-paper px-4 py-2.5 text-base transition-colors hover:border-brass/50"
    >
      <span className="font-semibold">{t("checklistTitle")}</span>
      <span className="flex items-center gap-2 text-muted-foreground">
        <span
          role="progressbar"
          aria-label={t("progress", { done, total: items.length })}
          aria-valuemin={0}
          aria-valuemax={items.length}
          aria-valuenow={done}
          className="flex gap-1"
        >
          {items.map((item) => (
            <span key={item.key} className={cn("h-1.5 w-7 rounded-full", item.done ? "bg-success" : "bg-border")} />
          ))}
        </span>
        {t("progress", { done, total: items.length })}
      </span>
      <span className="ml-auto flex items-center gap-1 font-medium text-primary">
        {t("barNext", { step: t(`next.${next.key}.cta`) })} <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden />
      </span>
    </Link>
  );
}

export async function GettingStarted({ event }: { event: { id: string; status: string; plan: string } }) {
  const [t, { items, done, next }] = await Promise.all([getTranslations("onboarding"), loadSteps(event)]);
  if (!next) return null;

  return (
    <section aria-labelledby="next-step-title" className="overflow-hidden rounded-2xl border bg-card shadow-sm">
      <div className="relative grid gap-4 bg-gradient-to-br from-paper via-paper to-accent p-6 md:p-8">
        <p className="text-sm font-semibold tracking-[0.18em] text-brass-deep uppercase">
          {t("checklistTitle")} · {t("stepsLeft", { count: items.length - done })}
        </p>
        <h2 id="next-step-title" className="font-heading text-3xl leading-tight font-semibold md:text-4xl">
          {t(`items.${next.key}`)}
        </h2>
        <p className="max-w-xl text-muted-foreground">{t(`next.${next.key}.body`)}</p>
        <div>
          <Link href={next.href} className={buttonVariants({ size: "lg", className: "h-11 px-5" })}>
            {t(`next.${next.key}.cta`)} <ArrowRight aria-hidden />
          </Link>
        </div>
      </div>
      <nav aria-label={t("allSteps")} className="border-t px-4 py-3 md:px-6">
        <ol className="grid grid-cols-2 gap-1 sm:grid-cols-4">
          {items.map((item, i) => (
            <li key={item.key}>
              <Link
                href={item.href}
                aria-current={item === next ? "step" : undefined}
                className={cn("flex items-center gap-2.5 rounded-lg px-2 py-2 text-base transition-colors hover:bg-muted", item === next && "bg-muted")}
              >
                <span
                  className={cn(
                    "grid size-6 shrink-0 place-items-center rounded-full text-sm font-semibold",
                    item.done ? "bg-success text-white" : item === next ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground ring-1 ring-border",
                  )}
                >
                  {item.done ? <Check className="size-3.5" aria-hidden /> : i + 1}
                </span>
                <span className={cn("leading-tight", item.done ? "text-muted-foreground" : "font-medium")}>{t(`items.${item.key}`)}</span>
                <span className="sr-only">({item.done ? t("doneLabel") : t("todoLabel")})</span>
              </Link>
            </li>
          ))}
        </ol>
        <p className="sr-only">{t("progress", { done, total: items.length })}</p>
      </nav>
    </section>
  );
}
