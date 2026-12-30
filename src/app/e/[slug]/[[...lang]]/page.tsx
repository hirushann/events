import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { longDate } from "@/lib/datetime";
import { INTL_LOCALE } from "@/lib/design/data";
import { guestLocale, guestPath } from "@/lib/guest-page";
import { findHousehold, getGuestEvent, hasGatePass, isPreview, type GuestEvent } from "@/server/guest";
import type { Locale } from "@/i18n/config";
import { unlockEvent } from "../actions";
import { GuestView } from "../guest-view";
import { PasswordForm, TabTitle } from "../islands";
import { Notice, PageLoading } from "../../notice";

// Rendering (Cache Components + ISR): event data is "use cache"d and tagged per event (src/server/guest.ts),
// so after the first visit each /e/:slug[/:lang] is served as a prerendered page and refreshed when the host
// edits it (updateTag). Only the personal-link parts and the password gate run per request.
// Cache Components needs at least one param here; real slugs are rendered on first visit.
// Guests arrive from shared links, not in-app navigation, so the route may block on its first (ISR) render.
export const instant = false;

export async function generateStaticParams() {
  return [{ slug: "__shell__" }];
}

type Props = PageProps<"/e/[slug]/[[...lang]]">;

async function load(params: Props["params"]) {
  const { slug, lang } = await params;
  const event = await getGuestEvent(slug);
  const locale = event && guestLocale(lang, event.languages);
  return event && locale ? { event, locale } : null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const loaded = await load(params);
  if (!loaded) return {};
  const { event, locale } = loaded;
  const t = await getTranslations({ locale, namespace: "guest" });
  // Private and unpublished events: no names, date or card in link previews.
  if (event.passwordHash) return { title: t("password.title") };
  if (!event.published) return { title: t("draft.title") };

  const first = event.functions[0];
  const date = first && longDate(first.startsAt, event.timezone, INTL_LOCALE[locale]);
  const description = date ? t("ogDescription", { date }) : t("invited");
  const shown = event.cards[locale] ?? event.card; // this language's own card in its link preview
  const images = shown
    ? [{ url: `/e/${event.slug}/card/${shown.hash}.jpg`, width: shown.width, height: shown.height, alt: event.title }]
    : undefined;
  const url = guestPath(event.slug, locale, event.languages);
  return {
    title: event.title,
    description,
    alternates: { canonical: url },
    openGraph: { type: "website", url, title: event.title, description, images, locale: INTL_LOCALE[locale].replace("-", "_") },
    twitter: { card: images ? "summary_large_image" : "summary", title: event.title, description, images },
  };
}

// Params are resolved outside <Suspense> so unknown events/languages get a real 404 status (crawlers,
// WhatsApp) and each URL gets its own ISR entry on first visit.
export default async function GuestPage({ params, searchParams }: Props) {
  const loaded = await load(params);
  if (!loaded) notFound();
  const { event, locale } = loaded;
  // Drafts: only the host's preview link shows the page, so nothing about them goes into the static shell.
  if (!event.published) {
    return (
      <Suspense fallback={<PageLoading />}>
        <Draft event={event} locale={locale} searchParams={searchParams} />
      </Suspense>
    );
  }
  if (!event.passwordHash) return <GuestView event={event} locale={locale} searchParams={searchParams} />;
  // Nothing about a protected event goes into the static shell: the gate reads the request.
  return (
    <Suspense fallback={<PageLoading />}>
      <Gate event={event} locale={locale} searchParams={searchParams} />
    </Suspense>
  );
}

async function Draft({ event, locale, searchParams }: { event: GuestEvent; locale: Locale; searchParams: Props["searchParams"] }) {
  const { preview } = await searchParams;
  const t = await getTranslations({ locale, namespace: "guest.draft" });
  await connection(); // a preview key expires, so checking it reads the clock: only ever at request time
  if (!isPreview(event.id, preview)) {
    return (
      <Notice lang={locale} title={t("title")}>
        <p>{t("body")}</p>
        <p className="text-sm text-muted-foreground">{t("guestHelp")}</p>
        <p className="text-sm text-muted-foreground">
          {t("hostHelp")}{" "}
          <Link href={`/dashboard/events/${event.id}`} className="font-medium text-primary underline underline-offset-4">
            {t("hostLink")}
          </Link>
        </p>
      </Notice>
    );
  }
  // The preview skips the password gate: the key already proves it's the host (or someone they shared it with).
  return (
    <>
      <TabTitle title={event.title} />
      <p role="status" lang={locale} className="sticky top-0 z-[60] bg-primary px-4 py-2 text-center text-sm font-medium text-white">
        {t("banner")}
      </p>
      <GuestView event={event} locale={locale} searchParams={searchParams} preview={String(preview)} />
    </>
  );
}

async function Gate({ event, locale, searchParams }: { event: GuestEvent; locale: Locale; searchParams: Props["searchParams"] }) {
  const { t: token } = await searchParams;
  // A personal link is proof of invitation, so it skips the password.
  const allowed = (await findHousehold(event.id, token)) !== null || (await hasGatePass(event.id, event.passwordHash!));
  if (allowed) return <GuestView event={event} locale={locale} searchParams={searchParams} />;
  const t = await getTranslations({ locale, namespace: "guest.password" });
  return (
    <div lang={locale}>
      <PasswordForm
        action={unlockEvent.bind(null, event.slug)}
        labels={{ title: t("title"), label: t("label"), submit: t("submit"), wrong: t("wrong") }}
      />
    </div>
  );
}
