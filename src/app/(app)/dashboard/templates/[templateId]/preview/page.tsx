import { ArrowLeft, Plus, RotateCcw } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { getTranslations } from "next-intl/server";
import { Envelope } from "@/app/e/[slug]/envelope";
import { sceneFilm } from "@/lib/guest-media";
import { sceneKind } from "@/app/e/[slug]/scene-kind";
import { LiveCard } from "@/app/e/[slug]/live-card";
import { buttonVariants } from "@/components/ui/button";
import { sampleData } from "@/lib/design/data";
import { designText, designToHtml, fontsUsed } from "@/lib/design/render-html";
import { designSchema, fontsCssUrl } from "@/lib/design/schema";
import { requireEventAccess, requireUserId } from "@/server/access";
import { db } from "@/server/db";
import { eventDataFor } from "@/server/designs";
import { UseTemplateButton } from "../../use-template-button";
import { pageTitle } from "@/lib/page-title";

export const generateMetadata = pageTitle("nav", "templates");

/**
 * Plays a template the way a guest will meet it: the entrance (with sound), then the card coming alive.
 * With ?event=, the card is filled with that event's names and dates and can be applied from here; with &use=1
 * (the gallery's "Use this template") the choice is put as Keep / Try another. Without an event, it can start
 * a new event or be tried on one of the host's own.
 */
export default async function TemplatePreviewPage({ params, searchParams }: PageProps<"/dashboard/templates/[templateId]/preview">) {
  await connection();
  const { templateId } = await params;
  const { event: eventId, use: choosing } = await searchParams;
  const [t, tGuest] = await Promise.all([getTranslations("design"), getTranslations("guest")]);

  const template = await db.template.findFirst({ where: { id: templateId, isActive: true } });
  const parsed = designSchema.safeParse(template?.design);
  if (!template || !parsed.success) notFound();
  const design = parsed.data;

  let data = sampleData(design.language, template.eventTypes);
  let use: string | undefined;
  if (typeof eventId === "string") {
    const { event, role } = await requireEventAccess(eventId);
    data = (await eventDataFor(event))(design.language);
    if (role !== "HELPER") use = event.id;
  }
  // Browsing without an event: the host's events this could be used for (owners and co-hosts only).
  const mine =
    typeof eventId === "string"
      ? []
      : await db.event.findMany({
          where: { deletedAt: null, status: { not: "ARCHIVED" }, members: { some: { userId: await requireUserId(), role: { in: ["OWNER", "COHOST"] } } } },
          orderBy: { createdAt: "desc" },
          take: 12,
          select: { id: true, title: true },
        });
  const keep = !!use && choosing === "1";
  const back = typeof eventId === "string" ? `/dashboard/events/${eventId}/design?new=1` : "/dashboard/templates";
  const title = data.hostNames || data.eventTitle || template.name;
  const scene = sceneKind(design.entrance);

  return (
    <div className="grid w-full max-w-[440px] gap-5">
      <Envelope
        card={null}
        title={title}
        storageKey={`template-preview:${template.id}`}
        musicUrl={null}
        latin={design.language === "en"}
        entrance={design.entrance}
        palette={design.palette}
        film={sceneFilm(scene)}
        labels={{ open: scene ? tGuest(`openHint.${scene}`) : tGuest("open"), openLabel: tGuest("openLabel"), mute: tGuest("mute"), unmute: tGuest("unmute"), dear: null }}
      />
      <LiveCard
        title={template.name}
        width={design.width}
        height={design.height}
        entrance={design.entrance}
        html={designToHtml(design, data, undefined, { animate: true })}
        fontsUrl={fontsCssUrl(fontsUsed(design), designText(design, data))}
      />
      <div className="grid gap-1 text-center">
        <h1 className="text-3xl">{template.name}</h1>
        <p className="text-base text-muted-foreground">{keep ? t("keepHint") : t("previewHint")}</p>
      </div>
      <div className="flex flex-wrap items-start justify-center gap-2">
        {use && <UseTemplateButton eventId={use} templateId={template.id} confirmReplace={false} primary label={keep ? t("keep") : undefined} />}
        {!eventId && (
          <Link href={`/dashboard/events/new?tpl=${template.key}`} className={buttonVariants({ size: "lg" })}>
            <Plus aria-hidden /> {t("useNew")}
          </Link>
        )}
        <Link href={back} className={buttonVariants({ variant: keep ? "outline" : "ghost", size: "lg" })}>
          <ArrowLeft aria-hidden /> {keep ? t("tryAnother") : t("backToTemplates")}
        </Link>
        {/* A plain link: a full reload is what replays the entrance. */}
        <a href="" className={buttonVariants({ variant: "ghost", size: "lg" })}>
          <RotateCcw aria-hidden /> {t("animation.replay")}
        </a>
      </div>
      {mine.length > 0 && (
        <nav aria-labelledby="use-existing" className="grid gap-2 border-t pt-4 text-center">
          <h2 id="use-existing" className="text-base font-medium text-muted-foreground">{t("useExisting")}</h2>
          <ul className="flex flex-wrap justify-center gap-2">
            {mine.map((e) => (
              <li key={e.id}>
                {/* A full page load, so the entrance plays again with that event's names. */}
                <a href={`/dashboard/templates/${template.id}/preview?event=${e.id}&use=1`} className={buttonVariants({ variant: "outline" })}>
                  {e.title}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      )}
    </div>
  );
}
