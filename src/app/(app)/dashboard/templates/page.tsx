import { connection } from "next/server";
import { getTranslations } from "next-intl/server";
import { sampleData } from "@/lib/design/data";
import { TemplateGallery } from "./gallery";
import { pageTitle } from "@/lib/page-title";

export const generateMetadata = pageTitle("nav", "templates");

export default async function TemplatesPage({ searchParams }: PageProps<"/dashboard/templates">) {
  await connection(); // the gallery reads the database per request
  const t = await getTranslations();
  return (
    <div className="grid gap-6">
      <div>
        <h1 className="text-4xl font-semibold">{t("nav.templates")}</h1>
        <p className="mt-1 text-base text-muted-foreground">{t("design.browseHint")}</p>
      </div>
      <TemplateGallery searchParams={await searchParams} basePath="/dashboard/templates" dataFor={sampleData} />
    </div>
  );
}
