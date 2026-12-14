import { CalendarDays, Mail, MapPin, Navigation, Phone, Shirt } from "lucide-react";
import { LogoMark } from "@/components/logo";
import Image from "next/image";
import { getTranslations } from "next-intl/server";
import { Fragment, Suspense, type ReactNode } from "react";
import { clockTime, zoneOffsetMinutes } from "@/lib/datetime";
import { INTL_LOCALE } from "@/lib/design/data";
import { guestPath, visibleFunctions, whatsappNumber, type SectionKey } from "@/lib/guest-page";
import type { Locale } from "@/i18n/config";
import { findHousehold, type GuestEvent } from "@/server/guest";
import { CARD_SIZES, Envelope } from "./envelope";
import { sceneKind } from "./scene-kind";
import { markOpened } from "./actions";
import { Countdown, LanguageLinks, MarkOpened, ZoneNote } from "./islands";
import { LiveCard } from "./live-card";
import { RsvpSection } from "./rsvp";

type Search = Promise<Record<string, string | string[] | undefined>>;
type Fn = GuestEvent["functions"][number];

type Guest = { name: string | null; token: string | null; badLink: boolean };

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
  children: (functions: Fn[], guest: Guest) => ReactNode;
}) {
  const { t: token } = await searchParams;
  const household = await findHousehold(event.id, token);
  return children(visibleFunctions(event.functions, household), {
    name: household?.name ?? null,
    token: household && typeof token === "string" ? token : null,
    // A ?t= that matches nothing: revoked, rotated or mistyped. Say so instead of quietly showing the public page.
    badLink: !household && typeof token === "string" && token.length > 0,
  });
}

/** RSVP block, per request (reads ?t=); nothing in the static shell. */
async function Rsvp({ event, locale, searchParams }: { event: GuestEvent; locale: Locale; searchParams: Search }) {
  const { t: token } = await searchParams;
  // First open of a personal link, noted for the host's Share tab. Sent from the browser, so the link
  // previews that chat apps fetch (no JavaScript) don't count as the guest opening it.
  const household = event.published ? await findHousehold(event.id, token) : null;
  return (
    <>
      {household && !household.openedAt && <MarkOpened action={markOpened.bind(null, event.slug, token)} />}
      <RsvpSection event={event} locale={locale} token={token} />
    </>
  );
}

const mapsSearch = (q: string) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;
const mapsDirections = (q: string) => `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(q)}`;
const pill = "inline-flex min-h-11 items-center gap-1.5 rounded-full border border-[#2f2a24]/20 bg-white px-4 text-sm font-medium";

export async function GuestView({ event, locale, searchParams }: { event: GuestEvent; locale: Locale; searchParams: Search }) {
  const [t, tLang, tApp] = await Promise.all([
    getTranslations({ locale, namespace: "guest" }),
    getTranslations({ locale, namespace: "languages" }),
    getTranslations({ locale, namespace: "app" }),
  ]);
  const intl = INTL_LOCALE[locale];
  const dateFmt = new Intl.DateTimeFormat(intl, { dateStyle: "full", timeZone: event.timezone });
  const time = (d: Date) => clockTime(d, event.timezone, intl);
  // Relatives abroad are told whose time this is ("Sri Lanka time"); guests in the same zone are not (see ZoneNote).
  const zoneName =
    event.timezone === "Asia/Colombo"
      ? t("sriLankaTime")
      : (new Intl.DateTimeFormat(intl, { timeZoneName: "short", timeZone: event.timezone }).formatToParts(new Date()).find((p) => p.type === "timeZoneName")?.value ?? event.timezone);
  // Letter-spacing and capitals are for Latin script only: spacing pulls Sinhala/Tamil vowel signs off their letters.
  const eyebrow = locale === "en" ? "text-sm tracking-[0.2em] text-[#6b5b45] uppercase" : "text-base text-[#6b5b45]";
  const card = event.card && { src: `/e/${event.slug}/card/${event.card.hash}.jpg`, width: event.card.width, height: event.card.height };
  const { page } = event;
  const personal = (render: (fns: Fn[], guest: Guest) => ReactNode) => (
    <Suspense fallback={render(event.functions, { name: null, token: null, badLink: false })}>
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
                {dateFmt.format(f.startsAt)} · {time(f.startsAt)}
                {f.endsAt && ` – ${time(f.endsAt)}`}
                <ZoneNote at={f.startsAt.getTime()} offset={zoneOffsetMinutes(f.startsAt, event.timezone)} label={zoneName} />
              </span>
            </p>
            {f.auspiciousAt && (
              <p className="font-medium text-[#8c2f39]">{t(event.ceremony === "hindu" ? "muhurtham" : "nekath", { time: time(f.auspiciousAt) })}</p>
            )}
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
  const contactButtons = (contact.phone || contact.email) && (
    <div className="flex flex-wrap justify-center gap-2">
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
  );
  const languageLinks = (token: string | null) =>
    event.languages.length > 1 && (
      <div className="flex justify-end">
        <LanguageLinks
          label={t("language")}
          current={locale}
          // The personal token is in the href itself, so an early tap (before JS loads) keeps the guest's link.
          links={event.languages.map((l) => {
            const href = guestPath(event.slug, l, event.languages);
            return { locale: l, href: token ? `${href}?t=${encodeURIComponent(token)}` : href, name: tLang(l) };
          })}
        />
      </div>
    );
  // What each section shows, given the functions this guest sees. A section with nothing to show returns
  // nothing, and then its heading is left out too.
  const content: Record<SectionKey, (fns: Fn[]) => ReactNode> = {
    welcome: () => page.welcome && <p className="text-lg whitespace-pre-line">{page.welcome}</p>,
    schedule,
    venue: venues,
    dressCode,
    faq: () =>
      page.faq.length > 0 && (
        <div className="grid gap-2">
          {page.faq.map((item, i) => (
            <details key={i} className="rounded-2xl bg-white p-4 shadow-sm">
              <summary className="-my-2 cursor-pointer py-2 font-medium">{item.q}</summary>
              <p className="mt-2 whitespace-pre-line">{item.a}</p>
            </details>
          ))}
        </div>
      ),
    contact: () =>
      (contact.name || contact.phone || contact.email) && (
        <div className="grid gap-3">
          {contact.name && <p className="text-center text-lg font-medium">{contact.name}</p>}
          {contactButtons}
        </div>
      ),
  };

  const scene = sceneKind(event.card?.entrance);
  const seenKey = `envelope:${event.slug}:${event.card?.entrance ?? "envelope"}`;
  return (
    <div lang={locale} className="pb-16 text-[17px] leading-relaxed">
      {/* Without JS the envelope can't open, so hide it. A guest who already opened it (this device) skips it. */}
      <noscript dangerouslySetInnerHTML={{ __html: "<style>[data-envelope]{display:none!important}html{overflow:auto!important}</style>" }} />
      <style href="envelope-seen" precedence="default">{"html[data-envelope-seen] [data-envelope]{display:none!important}"}</style>
      {/* No backslashes in this template literal: "\b" here would reach the browser as a backspace and never match.
          The host's preview and ?replay always play the entrance; a changed entrance plays again for everyone. */}
      <script dangerouslySetInnerHTML={{ __html: `try{!/[?&](?:replay|preview)(?:[=&]|$)/.test(location.search)&&localStorage.getItem(${JSON.stringify(seenKey)})&&document.documentElement.setAttribute("data-envelope-seen","")}catch(e){}` }} />
      {personal((_, guest) => (
        <Envelope
          card={card}
          title={event.title}
          storageKey={seenKey}
          musicUrl={page.musicUrl || null}
          latin={locale === "en"}
          entrance={event.card?.entrance}
          palette={event.card?.palette}
          labels={{ open: scene ? t(`openHint.${scene}`) : t("open"), openLabel: t("openLabel"), mute: t("mute"), unmute: t("unmute"), dear: guest.name ? t("dear", { name: guest.name }) : null }}
        />
      ))}
      <main className="mx-auto grid max-w-xl gap-10 px-4 pt-4">
        <header className="grid gap-5">
          {personal((_, guest) => languageLinks(guest.token))}
          {event.card?.animated ? (
            <LiveCard title={event.title} width={event.card.width} height={event.card.height} entrance={event.card.entrance} {...event.card.animated} />
          ) : card && (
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
                {(_, guest) =>
                  guest.badLink ? (
                    <div role="alert" className="mb-4 grid gap-3 rounded-2xl border border-[#8c2f39]/30 bg-[#8c2f39]/5 p-4">
                      <p className="font-medium text-[#8c2f39]">{t("rsvp.errors.notFound")}</p>
                      {contactButtons}
                    </div>
                  ) : (
                    guest.name && <p className="text-lg">{t("dear", { name: guest.name })}</p>
                  )
                }
              </Personal>
            </Suspense>
            <p className={eyebrow}>{t("invited")}</p>
            <h1 id="guest-title" tabIndex={-1} className="font-serif text-3xl font-semibold outline-none">{event.title}</h1>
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
            const frame = (fns: Fn[]) => {
              const body = content[s.key](fns);
              return body ? (
                <section aria-labelledby={`s-${s.key}`} className="grid gap-4">
                  <h2 id={`s-${s.key}`} className="text-center font-serif text-2xl font-semibold">
                    {s.title || t(`sections.${s.key}`)}
                  </h2>
                  {body}
                </section>
              ) : null;
            };
            // These three depend on which functions the household is invited to, so they resolve per request.
            const perGuest = s.key === "schedule" || s.key === "venue" || s.key === "dressCode";
            return <Fragment key={s.key}>{perGuest ? personal(frame) : frame(event.functions)}</Fragment>;
          })}
      </main>
      {event.branding && (
        // Every guest of a free event sees where the invitation came from: the product's main way of being found.
        <footer className="mx-auto grid max-w-md justify-items-center gap-2 px-6 pt-4 pb-10 text-center text-sm text-[#6b5b45]">
          <span aria-hidden className="mb-2 h-px w-16 bg-[#2f2a24]/15" />
          <a
            href={`/start?type=${event.type}${event.branding.templateKey ? `&tpl=${event.branding.templateKey}` : ""}&ref=invite`}
            className="inline-flex min-h-11 items-center gap-2 rounded-full border border-[#2f2a24]/15 bg-white/70 px-4 font-medium text-[#2f2a24]"
          >
            <LogoMark className="size-5" />
            {event.branding.templateKey ? t("loveDesign") : t("createOwn")}
          </a>
          <p className="text-xs">{t("madeWith", { app: tApp("name") })}</p>
        </footer>
      )}
    </div>
  );
}
