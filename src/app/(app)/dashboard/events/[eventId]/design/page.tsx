import { planInfo } from "@/server/settings";
import { fontsUsed } from "@/lib/design/render-html";
import { getTranslations } from "next-intl/server";
import { DesignThumb } from "@/components/design-thumb";
import { buttonVariants } from "@/components/ui/button";
import { kitFromPage, readBrandKit } from "@/lib/design/brand";
import { FORMAT_KEYS, isFormat } from "@/lib/design/formats";
import { fontsCssUrl } from "@/lib/design/schema";
import { skipsAuspicious } from "@/lib/events";
import { readCardByLanguage } from "@/lib/guest-page";
import { requireEventAccess } from "@/server/access";
import { db } from "@/server/db";
import { bgRemovalEnabled, eventDataFor, findCardDesign, loadEventDesign } from "@/server/designs";
import { eventLanguages } from "@/server/guest";
import { uploadsAvailable } from "@/server/local-uploads";
import { TemplateGallery } from "../../../templates/gallery";
import { BlankDesignButtons } from "./blank-design";
import { DesignEditor } from "./editor";
import { pageTitle } from "@/lib/page-title";
import { downloadsLocked } from "@/server/paymentslk";

export const generateMetadata = pageTitle("event.tabs", "design");

export default async function DesignPage({ params, searchParams }: PageProps<"/dashboard/events/[eventId]/design">) {
  const { eventId } = await params;
  const query = await searchParams;
  const { event, role } = await requireEventAccess(eventId);
  const canEdit = role !== "HELPER";
  const t = await getTranslations("design");
  const tLang = await getTranslations("languages");
  const base = `/dashboard/events/${event.id}/design`;
  const designs = await db.design.findMany({ where: { eventId: event.id }, orderBy: { updatedAt: "desc" }, select: { id: true, format: true, name: true } });
  const requested = typeof query.d === "string" ? query.d : null;

  // No design yet, or "New design": templates (cards) or a blank page in any format.
  if (!designs.length || (query.new && canEdit)) {
    return (
      <div className="grid gap-6">
        <section className="grid gap-4">
          <h2 className="text-lg">{t("pickTemplate")}</h2>
          <TemplateGallery
            searchParams={query}
            basePath={base}
            defaultType={event.type}
            dataFor={await eventDataFor(event)}
            use={canEdit ? { eventId: event.id } : undefined}
            preferLanguages={eventLanguages(event)}
            keepParams={query.new ? { new: "1" } : {}}
          />
        </section>
        {canEdit && (
          <section className="grid gap-2 border-t pt-6">
            <h2 className="text-lg">{t("startBlank")}</h2>
            <p className="-mt-1 text-base text-muted-foreground">{t("startBlankHint")}</p>
            <BlankDesignButtons eventId={event.id} formats={FORMAT_KEYS} />
          </section>
        )}
      </div>
    );
  }

  const loaded = (requested && (await loadEventDesign(event, requested))) || (await loadEventDesign(event)) || (await loadEventDesign(event, designs[0].id));
  if (!loaded) return null;
  const format = isFormat(loaded.row.format) ? loaded.row.format : "card";

  const locked = downloadsLocked(event.plan, await planInfo());

  if (!canEdit) {
    return (
      <div className="grid justify-items-start gap-4">
        <link rel="stylesheet" href={fontsCssUrl(fontsUsed(loaded.design))} precedence="default" />
        <DesignThumb design={loaded.design} data={loaded.data} width={320} />
        <p className="text-base text-muted-foreground">{t("readOnly")}</p>
        {locked ? (
          <p className="text-base text-muted-foreground">{t("downloadNeedsPlan")}</p>
        ) : (
          <div className="flex gap-2">
            <a className={buttonVariants({ variant: "outline" })} href={`/api/events/${event.id}/design/png?d=${loaded.row.id}`} download>
              {t("downloadPng")}
            </a>
            <a className={buttonVariants({ variant: "outline" })} href={`/api/events/${event.id}/design/pdf?d=${loaded.row.id}`} download>
              {t("downloadPdf")}
            </a>
          </div>
        )}
      </div>
    );
  }

  const versions = await db.designVersion.findMany({ where: { designId: loaded.row.id }, orderBy: { createdAt: "desc" }, take: 20, select: { id: true, updatedAt: true } });
  const names = Array.isArray(event.honorees) ? event.honorees.filter((n): n is string => typeof n === "string") : [];
  const kit = readBrandKit(event.brandKit) ?? kitFromPage(loaded.design, names);
  const card = loaded.row.format === "card" ? await findCardDesign(event) : null;

  return (
    <DesignEditor
      key={loaded.row.id}
      eventId={event.id}
      downloadsLocked={locked}
      designId={loaded.row.id}
      format={format}
      designs={designs.map((d) => ({ id: d.id, format: isFormat(d.format) ? d.format : "card", name: d.name }))}
      initial={loaded.doc}
      data={loaded.data}
      canUpload={uploadsAvailable()}
      bgRemoval={bgRemovalEnabled()}
      brandKit={kit}
      versions={versions.map((v) => ({ id: v.id, at: v.updatedAt.toISOString() }))}
      revision={loaded.row.revision}
      isCard={card?.id === loaded.row.id}
      languageCards={eventLanguages(event).slice(1).map((lang) => ({ lang, name: tLang(lang), designId: readCardByLanguage(event.cardByLanguage)[lang] ?? null }))}
      usesAuspicious={!skipsAuspicious(event.type, event.ceremony)}
    />
  );
}
