import { CheckCircle2, Circle } from "lucide-react";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { db } from "@/server/db";

/** First-run checklist on the event overview; disappears once every step is done. Callers checked access. */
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
  if (done === items.length) return null;

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("checklistTitle")}</CardTitle>
        <CardDescription>
          {t("checklistHint")} {t("progress", { done, total: items.length })}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <ol className="grid gap-1">
          {items.map(({ key, done, href }) => (
            <li key={key}>
              <Link href={href} className="flex items-center gap-3 rounded-lg px-2 py-2 text-sm hover:bg-muted">
                {done ? <CheckCircle2 className="size-5 text-emerald-600" aria-hidden /> : <Circle className="size-5 text-muted-foreground" aria-hidden />}
                <span className={done ? "text-muted-foreground line-through" : "font-medium"}>{t(`items.${key}`)}</span>
                <span className="sr-only">({done ? t("doneLabel") : t("todoLabel")})</span>
              </Link>
            </li>
          ))}
        </ol>
      </CardContent>
    </Card>
  );
}
