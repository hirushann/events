import { fontsUsed } from "@/lib/design/render-html";
import { LayoutTemplate, Play } from "lucide-react";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { DesignThumb } from "@/components/design-thumb";
import { EmptyState } from "@/components/empty-state";
import { buttonVariants } from "@/components/ui/button";
import { EventType } from "@/generated/prisma/enums";
import type { PlaceholderData } from "@/lib/design/render-html";
import { designSchema, fontsCssUrl, TEMPLATE_STYLES } from "@/lib/design/schema";
import { cn } from "@/lib/utils";
import { locales, type Locale } from "@/i18n/config";
import { db } from "@/server/db";

type Filters = { type?: string; language?: string; style?: string };

// Unknown query values are ignored rather than passed to the DB.
const pick = <T extends string>(value: unknown, allowed: readonly T[]) =>
  allowed.includes(value as T) ? (value as T) : undefined;

/**
 * Template gallery filtered by ?type=&language=&style= (plain links, no JS). With `use`, each card can be
 * applied to that event; otherwise it's browse-only. A filter option that would show nothing is left out, and
 * the rest say how many templates they lead to. `preferLanguages` (an event's languages) puts those first.
 */
export async function TemplateGallery({
  searchParams,
  basePath,
  defaultType,
  dataFor,
  use,
  preferLanguages = [],
  keepParams = {},
}: {
  searchParams: Record<string, string | string[] | undefined>;
  basePath: string;
  defaultType?: EventType;
  /** Placeholder values for a card in this language; outside an event, also by the template's event types. */
  dataFor: (language: Locale, eventTypes: unknown[]) => PlaceholderData;
  use?: { eventId: string };
  preferLanguages?: readonly string[];
  /** Query params of the host page to carry through the filter links (e.g. new=1 on the Design tab). */
  keepParams?: Record<string, string>;
}) {
  const t = await getTranslations();
  // "all" lets the host clear the event-type default.
  const filters: Filters = {
    type: searchParams.type === "all" ? undefined : (pick(searchParams.type, Object.values(EventType)) ?? defaultType),
    language: pick(searchParams.language, locales),
    style: pick(searchParams.style, TEMPLATE_STYLES),
  };

  // The catalogue is small: load it once, filter here, and count what each filter option would show.
  const all = (await db.template.findMany({ where: { isActive: true }, orderBy: { sortOrder: "asc" } })).map((t) => ({
    ...t,
    types: Array.isArray(t.eventTypes) ? (t.eventTypes as unknown[]) : [],
  }));
  const matches = (f: Filters) => all.filter((t) => (!f.type || t.types.includes(f.type)) && (!f.language || t.language === f.language) && (!f.style || t.style === f.style));
  const rank = (language: string) => {
    const i = preferLanguages.indexOf(language);
    return i < 0 ? preferLanguages.length : i;
  };
  // The event's own languages first (unless one language is being filtered for anyway); otherwise catalogue order.
  const templates = matches(filters).sort((a, b) => rank(a.language) - rank(b.language));
  const count = (key: keyof Filters, value?: string) => matches({ ...filters, [key]: value }).length;

  const href = (key: keyof Filters, value?: string) => {
    const params = new URLSearchParams(keepParams);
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
      {/* Only the fonts the templates on screen use, not the whole catalogue. */}
      {templates.length > 0 && <link rel="stylesheet" href={fontsCssUrl(templates.flatMap((x) => { const d = designSchema.safeParse(x.design); return d.success ? fontsUsed(d.data) : []; }))} precedence="default" />}
      <div className="grid gap-3">
        {groups.map((group) => (
          <nav key={group.key} aria-label={group.label} className="-mx-4 flex items-center gap-2 overflow-x-auto px-4 md:mx-0 md:px-0">
            <span className="shrink-0 text-base text-muted-foreground">{group.label}</span>
            {[{ value: undefined, label: t("design.all") }, ...group.options].map(({ value, label }) => {
              const active = filters[group.key] === value;
              const n = count(group.key, value);
              if (value && !n && !active) return null; // a dead end: don't offer it ("All" always stays)
              return (
                <Link
                  key={value ?? "all"}
                  href={href(group.key, value)}
                  aria-current={active ? "true" : undefined}
                  className={cn(
                    "shrink-0 rounded-full border px-3 py-1.5 text-base whitespace-nowrap",
                    active ? "border-primary bg-primary text-primary-foreground" : "hover:bg-muted",
                  )}
                >
                  {value && n ? t("design.count", { label, count: n }) : label}
                </Link>
              );
            })}
          </nav>
        ))}
      </div>

      {templates.length === 0 ? (
        <EmptyState icon={LayoutTemplate} title={t("design.noTemplatesTitle")} body={t("design.noTemplates")}>
          <Link href={`${basePath}?${new URLSearchParams({ ...keepParams, ...(defaultType && { type: "all" }) })}`} className={buttonVariants({ variant: "outline", size: "lg" })}>
            {t("design.clearFilters")}
          </Link>
        </EmptyState>
      ) : (
        <ul className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 xl:grid-cols-4">
          {templates.map((template) => {
            const design = designSchema.parse(template.design);
            return (
              <li key={template.id} className="grid content-start gap-2">
                {/* The thumbnail plays the template as guests will see it: entrance, sound and all.
                    A plain link (full page load): the live card sizes itself with an inline script. */}
                <a
                  href={`/dashboard/templates/${template.id}/preview${use ? `?event=${use.eventId}` : ""}`}
                  aria-label={t("design.previewOf", { name: template.name })}
                  className="panel-link group relative block overflow-hidden rounded-2xl border bg-muted shadow-card"
                >
                  <DesignThumb design={design} data={dataFor(design.language, template.types)} />
                  <span className="absolute inset-x-0 bottom-0 flex items-center justify-center gap-1.5 bg-black/55 py-2 text-base font-medium text-white transition-colors group-hover:bg-black/75">
                    <Play aria-hidden className="size-4 fill-current" /> {t("design.previewTemplate")}
                  </span>
                </a>
                <p className="text-base font-medium">{template.name}</p>
                <p className="text-sm text-muted-foreground">
                  {t(`languages.${design.language}`)} · {t(`design.styles.${template.style}`)}
                </p>
                {/* Plays the opening with this event's names first; the host keeps it or tries another there. */}
                {use && (
                  <a href={`/dashboard/templates/${template.id}/preview?event=${use.eventId}&use=1`} className={buttonVariants({ variant: "outline" })}>
                    {t("design.use")}
                  </a>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
