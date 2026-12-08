import { ArrowRight, Check } from "lucide-react";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { db } from "@/server/db";

/**
 * First-run guide on the event overview: the next step to take, big and with one button, over a stepper of
 * all four. Disappears once every step is done. Callers checked access.
 */
export async function GettingStarted({ event }: { event: { id: string; status: string } }) {
  const [t, functions, designs, households] = await Promise.all([
    getTranslations("onboarding"),
    db.function.count({ where: { eventId: event.id } }),
    db.design.count({ where: { eventId: event.id } }),
    db.household.count({ where: { eventId: event.id, deletedAt: null } }),
  ]);
  const base = `/dashboard/events/${event.id}`;
  const items = [
    { key: "functions", done: functions > 0, href: `${base}#functions-title` },
    { key: "design", done: designs > 0, href: `${base}/design` },
    { key: "guests", done: households > 0, href: `${base}/guests` },
    { key: "publish", done: event.status === "PUBLISHED", href: `${base}/share` },
  ] as const;
  const done = items.filter((i) => i.done).length;
  const next = items.find((i) => !i.done);
  if (!next) return null;
  const n = items.indexOf(next) + 1;

  return (
    <section aria-labelledby="next-step-title" className="overflow-hidden rounded-2xl border bg-card shadow-sm">
      <div className="relative grid gap-4 bg-gradient-to-br from-paper via-paper to-accent p-6 md:p-8">
        <p className="text-xs font-semibold tracking-[0.18em] text-brass uppercase">
          {t("checklistTitle")} · {t("stepOf", { n, total: items.length })}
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
                className={cn("flex items-center gap-2.5 rounded-lg px-2 py-2 text-sm transition-colors hover:bg-muted", item === next && "bg-muted")}
              >
                <span
                  className={cn(
                    "grid size-6 shrink-0 place-items-center rounded-full text-xs font-semibold",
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
