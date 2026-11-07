import { CalendarDays, Mail, MapPin, Navigation, Phone, Shirt } from "lucide-react";
import Image from "next/image";
import { getTranslations } from "next-intl/server";
import { Suspense, type ReactNode } from "react";
import { INTL_LOCALE } from "@/lib/design/data";
import { guestPath, visibleFunctions, whatsappNumber, type SectionKey } from "@/lib/guest-page";
import type { Locale } from "@/i18n/config";
import { findHousehold, type GuestEvent } from "@/server/guest";
import { CARD_SIZES, Envelope } from "./envelope";
import { Countdown, LanguageLinks } from "./islands";
import { RsvpSection } from "./rsvp";

type Search = Promise<Record<string, string | string[] | undefined>>;
type Fn = GuestEvent["functions"][number];

/**
 * Guest-specific bits (?t= personal link): greeting and the functions this household is invited to.
 * Rendered inside <Suspense> so the rest of the page stays static; the fallback is the public view.
 */
async function Personal({
  event,
  searchParams,
  children,
}: {
  event: GuestEvent;
  searchParams: Search;
  children: (functions: Fn[], householdName: string | null) => ReactNode;
}) {
  const { t: token } = await searchParams;
  const household = await findHousehold(event.id, token);
  return children(visibleFunctions(event.functions, household), household?.name ?? null);
}

/** RSVP block, per request (reads ?t=); nothing in the static shell. */
async function Rsvp({ event, locale, searchParams }: { event: GuestEvent; locale: Locale; searchParams: Search }) {
  const { t: token } = await searchParams;
  return <RsvpSection event={event} locale={locale} token={token} />;
}

const mapsSearch = (q: string) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;
const mapsDirections = (q: string) => `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(q)}`;
const pill = "inline-flex min-h-10 items-center gap-1.5 rounded-full border border-[#2f2a24]/20 bg-white px-4 text-sm font-medium";

export async function GuestView({ event, locale, searchParams }: { event: GuestEvent; locale: Locale; searchParams: Search }) {
  const [t, tLang] = await Promise.all([
    getTranslations({ locale, namespace: "guest" }),
    getTranslations({ locale, namespace: "languages" }),
  ]);
  const intl = INTL_LOCALE[locale];
  const dateFmt = new Intl.DateTimeFormat(intl, { dateStyle: "full", timeZone: event.timezone });
  const timeFmt = new Intl.DateTimeFormat(intl, { timeStyle: "short", timeZone: event.timezone });
  const card = event.card && { src: `/e/${event.slug}/card/${event.card.hash}.jpg`, width: event.card.width, height: event.card.height };
  const { page } = event;
  const personal = (render: (fns: Fn[], name: string | null) => ReactNode) => (
    <Suspense fallback={render(event.functions, null)}>
      <Personal event={event} searchParams={searchParams}>
        {render}
      </Personal>
    </Suspense>
  );

  const schedule = (fns: Fn[]) =>
    fns.length === 0 ? (
      <p>{t("noFunctions")}</p>
    ) : (
      <ol className="grid gap-4">
        {fns.map((f) => (
          <li key={f.id} className="grid gap-1 rounded-2xl bg-white p-4 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-lg font-semibold">{f.name}</h3>
              <Countdown at={f.startsAt.toISOString()} locale={intl} />
            </div>
            <p className="flex items-start gap-2">
              <CalendarDays className="mt-0.5 size-4 shrink-0" aria-hidden />
              <span>
                {dateFmt.format(f.startsAt)} · {timeFmt.format(f.startsAt)}
                {f.endsAt && `–${timeFmt.format(f.endsAt)}`}
              </span>
            </p>
            {f.auspiciousAt && <p className="font-medium text-[#8c2f39]">{t("nekath", { time: timeFmt.format(f.auspiciousAt) })}</p>}
            {f.venueName && (
              <p className="flex items-start gap-2">
                <MapPin className="mt-0.5 size-4 shrink-0" aria-hidden /> {f.venueName}
              </p>
            )}
            {f.notes && <p className="whitespace-pre-line text-sm text-[#6b5b45]">{f.notes}</p>}
          </li>
        ))}
      </ol>
    );

  const venues = (fns: Fn[]) => {
    const unique = new Map<string, { name: string | null; address: string | null; mapUrl: string | null; functions: string[] }>();
    for (const f of fns) {
      if (!f.venueName && !f.venueAddress) continue;
      const key = `${f.venueName}|${f.venueAddress}`;
      const v = unique.get(key) ?? { name: f.venueName, address: f.venueAddress, mapUrl: f.mapUrl, functions: [] };
      v.functions.push(f.name);
      v.mapUrl ??= f.mapUrl;
      unique.set(key, v);
    }
    if (unique.size === 0) return null;
    return (
      <ul className="grid gap-4">
        {[...unique.values()].map((v) => {
          const query = [v.name, v.address].filter(Boolean).join(", ");
          return (
            <li key={query} className="grid gap-2 rounded-2xl bg-white p-4 shadow-sm">
              {v.name && <h3 className="text-lg font-semibold">{v.name}</h3>}
              {v.address && <p className="whitespace-pre-line">{v.address}</p>}
              <p className="text-sm text-[#6b5b45]">{v.functions.join(" · ")}</p>
              <div className="flex flex-wrap gap-2">
                <a className={pill} href={v.mapUrl ?? mapsSearch(query)} target="_blank" rel="noopener noreferrer">
                  <MapPin className="size-4" aria-hidden /> {t("map")}
                </a>
                <a className={pill} href={mapsDirections(query)} target="_blank" rel="noopener noreferrer">
                  <Navigation className="size-4" aria-hidden /> {t("directions")}
                </a>
              </div>
            </li>
          );
        })}
      </ul>
    );
  };

  const dressCode = (fns: Fn[]) => {
    const perFunction = fns.filter((f) => f.dressCode);
    if (!page.dressCode && perFunction.length === 0) return null;
    return (
      <div className="grid gap-2">
        {page.dressCode && <p className="whitespace-pre-line">{page.dressCode}</p>}
        {perFunction.length > 0 && (
          <ul className="grid gap-1">
            {perFunction.map((f) => (
              <li key={f.id} className="flex items-start gap-2">
                <Shirt className="mt-0.5 size-4 shrink-0" aria-hidden />
                <span>
                  <span className="font-medium">{f.name}:</span> {f.dressCode}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    );
  };

  const { contact } = page;
  const content: Record<SectionKey, () => ReactNode> = {
    welcome: () => page.welcome && <p className="text-lg whitespace-pre-line">{page.welcome}</p>,
    schedule: () => personal((fns) => schedule(fns)),
    venue: () => personal((fns) => venues(fns)),
    dressCode: () => personal((fns) => dressCode(fns)),
    faq: () =>
      page.faq.length > 0 && (
        <div className="grid gap-2">
          {page.faq.map((item, i) => (
            <details key={i} className="rounded-2xl bg-white p-4 shadow-sm">
              <summary className="cursor-pointer font-medium">{item.q}</summary>
              <p className="mt-2 whitespace-pre-line">{item.a}</p>
            </details>
          ))}
        </div>
      ),
    contact: () =>
      (contact.name || contact.phone || contact.email) && (
        <div className="grid gap-3">
          {contact.name && <p className="text-lg font-medium">{contact.name}</p>}
          <div className="flex flex-wrap gap-2">
            {contact.phone && (
              <a className={pill} href={`tel:${contact.phone.replace(/[^\d+]/g, "")}`}>
                <Phone className="size-4" aria-hidden /> {t("call")}
              </a>
            )}
            {contact.phone && contact.whatsapp && (
              <a className={pill} href={`https://wa.me/${whatsappNumber(contact.phone)}`} target="_blank" rel="noopener noreferrer">
                {t("whatsapp")}
              </a>
            )}
            {contact.email && (
              <a className={pill} href={`mailto:${contact.email}`}>
                <Mail className="size-4" aria-hidden /> {t("email")}
              </a>
            )}
          </div>
        </div>
      ),
  };

  return (
    <div lang={locale} className="pb-16">
      {/* Without JS the envelope can't open, so hide it. */}
      <noscript dangerouslySetInnerHTML={{ __html: "<style>[data-envelope]{display:none!important}html{overflow:auto!important}</style>" }} />
      <Envelope
        card={card}
        title={event.title}
        musicUrl={page.musicUrl || null}
        labels={{ open: t("open"), openLabel: t("openLabel"), mute: t("mute"), unmute: t("unmute") }}
      />
      <main className="mx-auto grid max-w-xl gap-10 px-4 pt-4">
        <header className="grid gap-5">
          {event.languages.length > 1 && (
            <div className="flex justify-end">
              <LanguageLinks
                label={t("language")}
                current={locale}
                links={event.languages.map((l) => ({ locale: l, href: guestPath(event.slug, l, event.languages), name: tLang(l) }))}
              />
            </div>
          )}
          {card && (
            <Image
              src={card.src}
              width={card.width}
              height={card.height}
              sizes={CARD_SIZES}
              preload // the LCP element; same srcset as the envelope's copy, so one download
              alt={event.title}
              className="mx-auto w-full max-w-[440px] rounded-lg shadow-lg"
            />
          )}
          <div className="grid gap-1 text-center">
            <Suspense fallback={null}>
              <Personal event={event} searchParams={searchParams}>
                {(_, name) => name && <p className="text-lg">{t("dear", { name })}</p>}
              </Personal>
            </Suspense>
            <p className="text-sm tracking-[0.2em] text-[#6b5b45] uppercase">{t("invited")}</p>
            <h1 className="font-serif text-3xl font-semibold">{event.title}</h1>
            {event.rsvpDeadline && (
              <p className="text-sm text-[#6b5b45]">{t("replyBy", { date: dateFmt.format(event.rsvpDeadline) })}</p>
            )}
          </div>
        </header>

        <Suspense fallback={null}>
          <Rsvp event={event} locale={locale} searchParams={searchParams} />
        </Suspense>

        {page.sections
          .filter((s) => s.visible)
          .map((s) => {
            const body = content[s.key]();
            if (!body) return null;
            return (
              <section key={s.key} aria-labelledby={`s-${s.key}`} className="grid gap-4">
                <h2 id={`s-${s.key}`} className="text-center font-serif text-2xl font-semibold">
                  {s.title || t(`sections.${s.key}`)}
                </h2>
                {body}
              </section>
            );
          })}
      </main>
    </div>
  );
}
