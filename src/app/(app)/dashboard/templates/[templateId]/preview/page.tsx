import { ArrowLeft, RotateCcw } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { getTranslations } from "next-intl/server";
import { Envelope } from "@/app/e/[slug]/envelope";
import { sceneKind } from "@/app/e/[slug]/scene-kind";
import { LiveCard } from "@/app/e/[slug]/live-card";
import { buttonVariants } from "@/components/ui/button";
import { sampleData } from "@/lib/design/data";
import { designText, designToHtml, fontsUsed } from "@/lib/design/render-html";
import { designSchema, fontsCssUrl } from "@/lib/design/schema";
import { requireEventAccess } from "@/server/access";
import { db } from "@/server/db";
import { eventDataFor } from "@/server/designs";
import { UseTemplateButton } from "../../use-template-button";

/**
 * Plays a template the way a guest will meet it: the entrance (with sound), then the card coming alive.
 * With ?event=, the card is filled with that event's names and dates and can be applied from here.
 */
export default async function TemplatePreviewPage({ params, searchParams }: PageProps<"/dashboard/templates/[templateId]/preview">) {
  await connection();
  const { templateId } = await params;
  const { event: eventId } = await searchParams;
  const [t, tGuest] = await Promise.all([getTranslations("design"), getTranslations("guest")]);

  const template = await db.template.findFirst({ where: { id: templateId, isActive: true } });
  const parsed = designSchema.safeParse(template?.design);
  if (!template || !parsed.success) notFound();
  const design = parsed.data;

  let data = sampleData(design.language);
  let use: string | undefined;
  if (typeof eventId === "string") {
    const { event, role } = await requireEventAccess(eventId);
    data = (await eventDataFor(event))(design.language);
    if (role !== "HELPER") use = event.id;
  }
  const back = typeof eventId === "string" ? `/dashboard/events/${eventId}/design?new=1` : "/dashboard/templates";
  const title = data.hostNames || data.eventTitle || template.name;
  const scene = sceneKind(design.entrance);

  return (
    <div className="mx-auto grid w-full max-w-[440px] gap-5">
      <Envelope
        card={null}
        title={title}
        storageKey={`template-preview:${template.id}`}
        musicUrl={null}
        latin={design.language === "en"}
        entrance={design.entrance}
        palette={design.palette}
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
        <h1 className="text-3xl font-semibold">{template.name}</h1>
        <p className="text-sm text-muted-foreground">{t("previewHint")}</p>
      </div>
      <div className="flex flex-wrap items-start justify-center gap-2">
        <Link href={back} className={buttonVariants({ variant: "ghost" })}>
          <ArrowLeft aria-hidden /> {t("backToTemplates")}
        </Link>
        {/* A plain link: a full reload is what replays the entrance. */}
        <a href="" className={buttonVariants({ variant: "outline" })}>
          <RotateCcw aria-hidden /> {t("animation.replay")}
        </a>
        {use && <UseTemplateButton eventId={use} templateId={template.id} confirmReplace={false} />}
      </div>
    </div>
  );
}
