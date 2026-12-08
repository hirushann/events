import { Play } from "lucide-react";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { DesignThumb } from "@/components/design-thumb";
import { EventType } from "@/generated/prisma/enums";
import type { PlaceholderData } from "@/lib/design/render-html";
import { designSchema, fontsCssUrl, TEMPLATE_STYLES } from "@/lib/design/schema";
import { cn } from "@/lib/utils";
import { locales, type Locale } from "@/i18n/config";
import { db } from "@/server/db";
import { UseTemplateButton } from "./use-template-button";

type Filters = { type?: string; language?: string; style?: string };

// Unknown query values are ignored rather than passed to the DB.
const pick = <T extends string>(value: unknown, allowed: readonly T[]) =>
  allowed.includes(value as T) ? (value as T) : undefined;

/**
 * Template gallery filtered by ?type=&language=&style= (plain links, no JS). With `use`, each card can be
 * applied to that event; otherwise it's browse-only.
 */
export async function TemplateGallery({
  searchParams,
  basePath,
  defaultType,
  dataFor,
  use,
}: {
  searchParams: Record<string, string | string[] | undefined>;
  basePath: string;
  defaultType?: EventType;
  dataFor: (language: Locale) => PlaceholderData;
  use?: { eventId: string; hasDesign: boolean };
}) {
  const t = await getTranslations();
  // "all" lets the host clear the event-type default.
  const filters: Filters = {
    type: searchParams.type === "all" ? undefined : (pick(searchParams.type, Object.values(EventType)) ?? defaultType),
    language: pick(searchParams.language, locales),
    style: pick(searchParams.style, TEMPLATE_STYLES),
  };

  const templates = await db.template.findMany({
    where: {
      isActive: true,
      language: filters.language,
      style: filters.style,
      ...(filters.type && { eventTypes: { array_contains: filters.type } }),
    },
    orderBy: { sortOrder: "asc" },
  });

  const href = (key: keyof Filters, value?: string) => {
    const params = new URLSearchParams();
    const next = { ...filters, [key]: value };
    for (const [k, v] of Object.entries(next)) if (v) params.set(k, v);
    if (!next.type && defaultType) params.set("type", "all");
    const qs = params.toString();
    return qs ? `${basePath}?${qs}` : basePath;
  };

  const groups: { key: keyof Filters; label: string; options: { value: string; label: string }[] }[] = [
    { key: "type", label: t("design.filterType"), options: Object.values(EventType).map((v) => ({ value: v, label: t(`events.types.${v}`) })) },
    { key: "language", label: t("design.filterLanguage"), options: locales.map((v) => ({ value: v, label: t(`languages.${v}`) })) },
    { key: "style", label: t("design.filterStyle"), options: TEMPLATE_STYLES.map((v) => ({ value: v, label: t(`design.styles.${v}`) })) },
  ];

  return (
    <div className="grid gap-6">
      <link rel="stylesheet" href={fontsCssUrl()} precedence="default" />
      <div className="grid gap-3">
        {groups.map((group) => (
          <nav key={group.key} aria-label={group.label} className="-mx-4 flex items-center gap-2 overflow-x-auto px-4 md:mx-0 md:px-0">
            <span className="shrink-0 text-sm text-muted-foreground">{group.label}</span>
            {[{ value: undefined, label: t("design.all") }, ...group.options].map(({ value, label }) => {
              const active = filters[group.key] === value;
              return (
                <Link
                  key={value ?? "all"}
                  href={href(group.key, value)}
                  aria-current={active ? "true" : undefined}
                  className={cn(
                    "shrink-0 rounded-full border px-3 py-1.5 text-sm whitespace-nowrap",
                    active ? "border-primary bg-primary text-primary-foreground" : "hover:bg-muted",
                  )}
                >
                  {label}
                </Link>
              );
            })}
          </nav>
        ))}
      </div>

      {templates.length === 0 ? (
        <p className="text-muted-foreground">{t("design.noTemplates")}</p>
      ) : (
        <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-4">
          {templates.map((template) => {
            const design = designSchema.parse(template.design);
            return (
              <li key={template.id} className="grid content-start gap-2">
                {/* The thumbnail plays the template as guests will see it: entrance, sound and all.
                    A plain link (full page load): the live card sizes itself with an inline script. */}
                <a
                  href={`/dashboard/templates/${template.id}/preview${use ? `?event=${use.eventId}` : ""}`}
                  aria-label={t("design.previewOf", { name: template.name })}
                  className="group relative flex aspect-[5/7] items-center justify-center overflow-hidden rounded-lg border bg-muted"
                >
                  <DesignThumb design={design} data={dataFor(design.language)} width={150} />
                  <span className="absolute inset-x-0 bottom-0 flex items-center justify-center gap-1.5 bg-black/55 py-2 text-sm font-medium text-white transition-colors group-hover:bg-black/75">
                    <Play aria-hidden className="size-4 fill-current" /> {t("design.previewTemplate")}
                  </span>
                </a>
                <p className="text-sm font-medium">{template.name}</p>
                <p className="text-xs text-muted-foreground">
                  {t(`languages.${design.language}`)} · {t(`design.styles.${template.style}`)}
                </p>
                {use && <UseTemplateButton eventId={use.eventId} templateId={template.id} confirmReplace={use.hasDesign} />}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
