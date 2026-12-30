import { CalendarDays, CalendarPlus, Download, Mail, MapPin, Navigation, Phone, Shirt, Sparkles } from "lucide-react";
import { LogoMark } from "@/components/logo";
import Image from "next/image";
import { getTranslations } from "next-intl/server";
import { Fragment, Suspense, type CSSProperties, type ReactNode } from "react";
import { appUrl } from "@/lib/app-url";
import { googleCalendarUrl } from "@/lib/calendar";
import { clockTime, longDate, zoneOffsetMinutes } from "@/lib/datetime";
import { INTL_LOCALE } from "@/lib/design/data";
import { functionName, guestPath, styleTone, titleLines, visibleFunctions, whatsappNumber, type SectionKey } from "@/lib/guest-page";
import type { Locale } from "@/i18n/config";
import { findHousehold, type GuestEvent } from "@/server/guest";
import { EARLY_TAP_JS } from "./early-tap";
import { backdropArt, backdropArtWide, sceneFilm } from "@/lib/guest-media";
import { CARD_SIZES, Envelope } from "./envelope";
import { sceneKind } from "./scene-kind";
import { markOpened } from "./actions";
import { BigCountdown, Countdown, LanguageLinks, MarkOpened, ZoneNote } from "./islands";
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
// The page below the card stays quiet so the host's card is the star: plum on near-white, Yaldevi titles over Plus Jakarta Sans.
const pill = "btn btn-secondary h-auto min-h-11 px-4 text-sm";
const classicBox = "rounded-2xl border border-border bg-white p-5 shadow-card sm:p-6";
// On a styled page blocks arrive as the guest reaches them. Without this script everything is simply there. Parts of
// the page stream in after it has run (the sections that depend on the guest's link), so it also watches for new blocks.
const REVEAL_JS = `(function(){if(!("IntersectionObserver" in window)||!("MutationObserver" in window))return;var d=document,o=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){e.target.setAttribute("data-in","");o.unobserve(e.target)}})},{rootMargin:"0px 0px -8% 0px"}),seen=new WeakSet(),scan=function(){d.querySelectorAll(".g-reveal").forEach(function(n){if(!seen.has(n)){seen.add(n);o.observe(n)}})};d.documentElement.classList.add("g-motion");scan();new MutationObserver(scan).observe(d.body,{childList:true,subtree:true})})()`;
const textLink = "inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-primary underline-offset-4 hover:underline";
const row = "flex items-start gap-2.5 [&>svg]:mt-1 [&>svg]:size-4 [&>svg]:shrink-0 [&>svg]:text-muted-foreground";

export async function GuestView({ event, locale, searchParams, preview }: { event: GuestEvent; locale: Locale; searchParams: Search; /** The host's draft preview key: kept on links that stay on this page. */ preview?: string }) {
  const [t, tLang, tApp] = await Promise.all([
    getTranslations({ locale, namespace: "guest" }),
    getTranslations({ locale, namespace: "languages" }),
    getTranslations({ locale, namespace: "app" }),
  ]);
  const intl = INTL_LOCALE[locale];
  const dateFmt = { format: (d: Date) => longDate(d, event.timezone, intl) };
  const latin = locale === "en";
  const pageUrl = `${appUrl()}${guestPath(event.slug, locale, event.languages)}`;
  const time = (d: Date) => clockTime(d, event.timezone, intl);
  // Relatives abroad are told whose time this is ("Sri Lanka time"); guests in the same zone are not (see ZoneNote).
  const zoneName =
    event.timezone === "Asia/Colombo"
      ? t("sriLankaTime")
      : (new Intl.DateTimeFormat(intl, { timeZoneName: "short", timeZone: event.timezone }).formatToParts(new Date()).find((p) => p.type === "timeZoneName")?.value ?? event.timezone);
  // Letter-spacing and capitals are for Latin script only: spacing pulls Sinhala/Tamil vowel signs off their letters.
  const eyebrow = latin ? "text-sm font-medium text-muted-foreground" : "text-base text-muted-foreground";
  // This language's own card when the host made one, else the main card.
  const shown = event.cards[locale] ?? event.card;
  const card = shown && { src: `/e/${event.slug}/card/${shown.hash}.jpg`, width: shown.width, height: shown.height };
  const name = (f: Fn) => functionName(f, locale);
  // The big countdown runs to the first function that has not started (the per-function chips cover the rest).
  const next = event.functions[0];
  const { page } = event;
  // A styled page is the invitation itself (themes.css); "classic" is the quiet page under the card.
  const styled = page.style !== "classic";
  const box = styled ? "g-item g-reveal" : classicBox;
  const h3 = styled ? "g-display text-2xl" : latin ? "font-heading text-xl" : "text-xl font-semibold";
  const personal = (render: (fns: Fn[], guest: Guest) => ReactNode) => (
    <Suspense fallback={render(event.functions, { name: null, token: null, badLink: false })}>
      <Personal event={event} searchParams={searchParams}>
        {render}
      </Personal>
    </Suspense>
  );

  const schedule = (fns: Fn[], guest: Guest) =>
    fns.length === 0 ? (
      <p className="text-center text-muted-foreground">{t("noFunctions")}</p>
    ) : (
      <ol className={styled ? "g-timeline" : "grid gap-4"}>
        {fns.map((f) => {
          const location = [f.venueName, f.venueAddress].filter(Boolean).join(", ");
          return (
          <li key={f.id} className={styled ? "g-stop g-reveal" : `grid gap-2 ${box}`}>
            {styled && <p className="g-time">{time(f.startsAt)}</p>}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className={h3}>{name(f)}</h3>
              {f.id !== next?.id && <Countdown at={f.startsAt.toISOString()} locale={intl} />}
            </div>
            <p className={row}>
              <CalendarDays aria-hidden />
              <span>
                {dateFmt.format(f.startsAt)} · {time(f.startsAt)}
                {f.endsAt && ` – ${time(f.endsAt)}`}
                <ZoneNote at={f.startsAt.getTime()} offset={zoneOffsetMinutes(f.startsAt, event.timezone)} label={zoneName} />
              </span>
            </p>
            {f.auspiciousAt && (
              <p className={`${row} font-medium`}>
                <Sparkles aria-hidden /> {t(event.ceremony === "hindu" ? "muhurtham" : "nekath", { time: time(f.auspiciousAt) })}
              </p>
            )}
            {f.venueName && (
              <p className={row}>
                <MapPin aria-hidden /> {f.venueName}
              </p>
            )}
            {f.notes && <p className="whitespace-pre-line text-sm text-muted-foreground">{f.notes}</p>}
            {/* Save the date straight from the Programme, before (or without) replying. */}
            <div className="mt-2 flex flex-wrap gap-x-6 border-t border-border pt-1.5">
              <a
                className={textLink}
                href={googleCalendarUrl(event.title, { id: f.id, name: name(f), startsAt: f.startsAt, endsAt: f.endsAt, location }, pageUrl)}
                target="_blank"
                rel="noopener noreferrer"
              >
                <CalendarPlus className="size-4" aria-hidden /> {t("rsvp.google")}
              </a>
              <a className={textLink} href={`/e/${event.slug}/calendar?f=${f.id}&l=${locale}${guest.token ? `&t=${encodeURIComponent(guest.token)}` : ""}`} download>
                <Download className="size-4" aria-hidden /> {t("rsvp.ics")}
              </a>
            </div>
          </li>
          );
        })}
      </ol>
    );

  const venues = (fns: Fn[]) => {
    const unique = new Map<string, { name: string | null; address: string | null; mapUrl: string | null; functions: string[] }>();
    for (const f of fns) {
      if (!f.venueName && !f.venueAddress) continue;
      const key = `${f.venueName}|${f.venueAddress}`;
      const v = unique.get(key) ?? { name: f.venueName, address: f.venueAddress, mapUrl: f.mapUrl, functions: [] };
      v.functions.push(name(f));
      v.mapUrl ??= f.mapUrl;
      unique.set(key, v);
    }
    if (unique.size === 0) return null;
    return (
      <ul className="grid gap-4">
        {[...unique.values()].map((v) => {
          const query = [v.name, v.address].filter(Boolean).join(", ");
          return (
            <li key={query} className={`grid gap-2 ${box} ${styled ? "g-feature" : ""}`}>
              {v.name && <h3 className={h3}>{v.name}</h3>}
              {v.address && <p className="whitespace-pre-line">{v.address}</p>}
              <p className="text-sm text-muted-foreground">{v.functions.join(" · ")}</p>
              <div className={`mt-1 flex flex-wrap gap-2 ${styled ? "justify-center" : ""}`}>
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
    if (!page.dressCode && perFunction.length === 0 && page.dressColors.length === 0) return null;
    const swatches = page.dressColors.length > 0 && (
      <ul className="g-swatches" aria-label={t("dressColors")}>
        {page.dressColors.map((c, i) => (
          <li key={i} className="g-swatch" style={{ background: c }} />
        ))}
      </ul>
    );
    if (styled) {
      return (
        <div className="g-reveal grid gap-6">
          {page.dressCode && <p className="g-lead">{page.dressCode}</p>}
          {swatches}
          {perFunction.length > 0 && (
            <ul className="mx-auto grid gap-2">
              {perFunction.map((f) => (
                <li key={f.id} className={row}>
                  <Shirt aria-hidden />
                  <span>
                    <span className="font-medium">{name(f)}:</span> {f.dressCode}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      );
    }
    return (
      <div className={`grid gap-3 ${box}`}>
        {page.dressCode && <p className="whitespace-pre-line">{page.dressCode}</p>}
        {swatches}
        {perFunction.length > 0 && (
          <ul className="grid gap-2">
            {perFunction.map((f) => (
              <li key={f.id} className={row}>
                <Shirt aria-hidden />
                <span>
                  <span className="font-medium">{name(f)}:</span> {f.dressCode}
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
            // A host previewing a draft stays in the preview when switching language.
            const query = [token && `t=${encodeURIComponent(token)}`, preview && `preview=${encodeURIComponent(preview)}`].filter(Boolean).join("&");
            return { locale: l, href: query ? `${href}?${query}` : href, name: tLang(l) };
          })}
        />
      </div>
    );
  // What each section shows, given the functions this guest sees. A section with nothing to show returns
  // nothing, and then its heading is left out too.
  const content: Record<SectionKey, (fns: Fn[], guest: Guest) => ReactNode> = {
    welcome: () => page.welcome && <p className={styled ? "g-lead g-reveal" : "text-center whitespace-pre-line text-lg leading-relaxed"}>{page.welcome}</p>,
    story: () =>
      (page.story || page.storyPhoto) && (
        <div className={styled ? "g-reveal grid gap-8" : "grid gap-5"}>
          {/* eslint-disable-next-line @next/next/no-img-element -- the host's own upload, shown at one small size, loaded only when reached */}
          {page.storyPhoto && <img src={page.storyPhoto} alt="" loading="lazy" decoding="async" className={styled ? "g-photo" : "mx-auto aspect-[4/5] w-full max-w-xs rounded-2xl object-cover shadow-card"} />}
          {page.story && <p className={styled ? "g-lead" : "text-center whitespace-pre-line text-lg leading-relaxed"}>{page.story}</p>}
        </div>
      ),
    gifts: () => page.gifts && <p className={styled ? "g-lead g-reveal" : "text-center whitespace-pre-line text-lg leading-relaxed"}>{page.gifts}</p>,
    schedule,
    venue: venues,
    dressCode,
    faq: () =>
      page.faq.length > 0 && (
        <div className="grid gap-2">
          {page.faq.map((item, i) => (
            <details key={i} className={`group ${box}`}>
              <summary className="-my-2 flex cursor-pointer list-none items-center justify-between gap-3 py-2 font-medium after:text-xl after:leading-none after:font-normal after:text-muted-foreground after:content-['+'] group-open:after:content-['−'] [&::-webkit-details-marker]:hidden">{item.q}</summary>
              <p className="mt-3 whitespace-pre-line text-muted-foreground">{item.a}</p>
            </details>
          ))}
        </div>
      ),
    contact: () =>
      (contact.name || contact.phone || contact.email) && (
        <div className="grid gap-3">
          {contact.name && <p className={styled ? "g-display text-center text-2xl" : "text-center text-lg font-medium"}>{contact.name}</p>}
          {contactButtons}
        </div>
      ),
  };

  const scene = sceneKind(event.card?.entrance);
  const seenKey = `envelope:${event.slug}:${event.card?.entrance ?? "envelope"}`;

  if (styled) {
    const names = titleLines(event.title);
    const nobody: Guest = { name: null, token: null, badLink: false };
    const shownSections = page.sections.filter((s) => s.visible);
    // Bands alternate: the opening is deep, the card sits on paper, then deep, paper, deep… down the page.
    const tone = (i: number) => (i % 2 === 0 ? "g-ground" : "g-leaf");
    return (
      <div lang={locale} data-style={page.style} className="g-page font-sans text-base leading-relaxed">
      {/* Without JS the envelope can't open, so hide it. A guest who already opened it (this device) skips it. */}
      <noscript dangerouslySetInnerHTML={{ __html: "<style>[data-envelope]{display:none!important}html{overflow:auto!important}</style>" }} />
      <style href="envelope-seen" precedence="default">{"html[data-envelope-seen] [data-envelope]{display:none!important}"}</style>
      {/* No backslashes in this template literal: "\b" here would reach the browser as a backspace and never match.
          The host's preview and ?replay always play the entrance; a changed entrance plays again for everyone. */}
      <script dangerouslySetInnerHTML={{ __html: `try{!/[?&](?:replay|preview)(?:[=&]|$)/.test(location.search)&&localStorage.getItem(${JSON.stringify(seenKey)})&&document.documentElement.setAttribute("data-envelope-seen","")}catch(e){}` }} />
      <script dangerouslySetInnerHTML={{ __html: EARLY_TAP_JS }} />
      {personal((_, guest) => (
        <Envelope
          card={card}
          title={event.title}
          storageKey={seenKey}
          musicUrl={page.musicUrl || null}
          latin={locale === "en"}
          entrance={event.card?.entrance}
          palette={shown?.palette}
          tone={styleTone(page.style)}
          film={sceneFilm(scene)}
          labels={{ open: scene ? t(`openHint.${scene}`) : t("open"), openLabel: t("openLabel"), mute: t("mute"), unmute: t("unmute"), dear: guest.name ? t("dear", { name: guest.name }) : null }}
        />
      ))}
        <main>
          <header className="g-ground g-hero" data-photo={page.coverPhoto ? "" : undefined} data-art={backdropArt(page.style) ? "" : undefined} style={{ "--g-art": backdropArt(page.style), "--g-art-wide": backdropArtWide(page.style) } as CSSProperties}>
            {/* The host's photo, under a wash of the style's colour (themes.css). The first thing on screen, so it loads first. */}
            {/* eslint-disable-next-line @next/next/no-img-element -- already shrunk on upload; a decoration behind the names */}
            {page.coverPhoto && <img src={page.coverPhoto} alt="" fetchPriority="high" decoding="async" className="g-cover" />}
            <div className="g-hero-top">{personal((_, guest) => languageLinks(guest.token))}</div>
            <div className="g-hero-body">
              <Suspense fallback={null}>
                <Personal event={event} searchParams={searchParams}>
                  {(_, guest) =>
                    guest.badLink ? (
                      <div role="alert" className="g-rsvp grid gap-3 text-base">
                        <p className="font-medium text-destructive">{t("rsvp.errors.notFound")}</p>
                        {contactButtons}
                      </div>
                    ) : (
                      guest.name && <p className="g-display text-2xl">{t("dear", { name: guest.name })}</p>
                    )
                  }
                </Personal>
              </Suspense>
              <p className="g-eyebrow">{t("invited")}</p>
              <h1 id="guest-title" tabIndex={-1} className="g-names" aria-label={event.title}>
                {names.lines.map((line, i) => (
                  <Fragment key={i}>
                    {i > 0 && <span aria-hidden className="g-joiner">{names.joiner}</span>}
                    <span aria-hidden>{line}</span>
                  </Fragment>
                ))}
              </h1>
              <span aria-hidden className="g-rule" />
              {next && (
                <p className="g-when">
                  <span className="g-eyebrow">{dateFmt.format(next.startsAt)}</span>
                  {next.venueName && <span className="text-muted-foreground">{next.venueName}</span>}
                </p>
              )}
              <a href="#rsvp" className="g-cta">{t("rsvp.title")}</a>
            </div>
            <p className="g-scroll g-eyebrow">{t("scroll")}</p>
          </header>

          <section aria-label={t("invited")} className="g-band g-leaf">
            <div className="g-inner">
          {shown?.animated ? (
                <LiveCard title={event.title} width={shown.width} height={shown.height} entrance={shown.entrance} {...shown.animated} />
              ) : card && (
                <Image
                  src={card.src}
                  width={card.width}
                  height={card.height}
                  sizes={CARD_SIZES}
                  preload // the LCP element; same srcset as the envelope's copy, so one download
                  alt={event.title}
                  className="g-card g-reveal"
                />
              )}
              {next && (
                <div className="g-reveal">
                  <BigCountdown
                    styled
                    at={next.startsAt.getTime()}
                    labels={{ title: t("countdown.title", { name: name(next) }), days: t("countdown.days"), hours: t("countdown.hours"), minutes: t("countdown.minutes") }}
                  />
                </div>
              )}
              {event.rsvpDeadline && <p className="text-center text-sm text-muted-foreground">{t("replyBy", { date: dateFmt.format(event.rsvpDeadline) })}</p>}
            </div>
          </section>

          {shownSections.map((s, i) => {
            const frame = (fns: Fn[], guest: Guest) => {
              const body = content[s.key](fns, guest);
              return body ? (
                <section aria-labelledby={`s-${s.key}`} className={`g-band ${tone(i)}`}>
                  <div className="g-inner">
                    <h2 id={`s-${s.key}`} className="g-title g-reveal">{s.title || t(`sections.${s.key}`)}</h2>
                    {body}
                  </div>
                </section>
              ) : null;
            };
            const perGuest = s.key === "schedule" || s.key === "venue" || s.key === "dressCode";
            return <Fragment key={s.key}>{perGuest ? personal(frame) : frame(event.functions, nobody)}</Fragment>;
          })}

          {/* The reply closes the invitation, as it would on paper; the opening has a button that jumps here. */}
          <div className={`g-band ${tone(shownSections.length)}`}>
            <div className="g-inner">
              <div className="g-rsvp">
                <Suspense fallback={null}>
                  <Rsvp event={event} locale={locale} searchParams={searchParams} />
                </Suspense>
              </div>
            </div>
          </div>
        </main>
      {event.branding && (
        // Every guest of a free event sees where the invitation came from: the product's main way of being found.
        <footer className="g-leaf mx-auto grid justify-items-center gap-2 px-6 pt-8 pb-10 text-center text-sm text-muted-foreground">
          <span aria-hidden className="mb-2 h-px w-10 bg-edge" />
          <a
            href={`/start?type=${event.type}${event.branding.templateKey ? `&tpl=${event.branding.templateKey}` : ""}&ref=${encodeURIComponent(`invite:${event.slug}`)}`}
            className="btn btn-secondary h-auto min-h-11 gap-2 px-4"
          >
            <LogoMark className="h-5 w-6" />
            {event.branding.templateKey ? t("loveDesign") : t("createOwn")}
          </a>
          <p className="text-xs">{t("madeWith", { app: tApp("name") })}</p>
        </footer>
      )}
        <script dangerouslySetInnerHTML={{ __html: REVEAL_JS }} />
      </div>
    );
  }

  return (
    <div lang={locale} className="bg-background pb-16 font-sans text-base leading-relaxed text-foreground">
      {/* Without JS the envelope can't open, so hide it. A guest who already opened it (this device) skips it. */}
      <noscript dangerouslySetInnerHTML={{ __html: "<style>[data-envelope]{display:none!important}html{overflow:auto!important}</style>" }} />
      <style href="envelope-seen" precedence="default">{"html[data-envelope-seen] [data-envelope]{display:none!important}"}</style>
      {/* No backslashes in this template literal: "\b" here would reach the browser as a backspace and never match.
          The host's preview and ?replay always play the entrance; a changed entrance plays again for everyone. */}
      <script dangerouslySetInnerHTML={{ __html: `try{!/[?&](?:replay|preview)(?:[=&]|$)/.test(location.search)&&localStorage.getItem(${JSON.stringify(seenKey)})&&document.documentElement.setAttribute("data-envelope-seen","")}catch(e){}` }} />
      <script dangerouslySetInnerHTML={{ __html: EARLY_TAP_JS }} />
      {personal((_, guest) => (
        <Envelope
          card={card}
          title={event.title}
          storageKey={seenKey}
          musicUrl={page.musicUrl || null}
          latin={locale === "en"}
          entrance={event.card?.entrance}
          palette={shown?.palette}
          film={sceneFilm(scene)}
          labels={{ open: scene ? t(`openHint.${scene}`) : t("open"), openLabel: t("openLabel"), mute: t("mute"), unmute: t("unmute"), dear: guest.name ? t("dear", { name: guest.name }) : null }}
        />
      ))}
      <main className="mx-auto grid max-w-xl gap-12 px-4 pt-4">
        <header className="grid gap-5">
          {personal((_, guest) => languageLinks(guest.token))}
          {shown?.animated ? (
            <LiveCard title={event.title} width={shown.width} height={shown.height} entrance={shown.entrance} {...shown.animated} />
          ) : card && (
            <Image
              src={card.src}
              width={card.width}
              height={card.height}
              sizes={CARD_SIZES}
              preload // the LCP element; same srcset as the envelope's copy, so one download
              alt={event.title}
              className="mx-auto w-full max-w-[440px] rounded-lg shadow-float"
            />
          )}
          <div className="grid gap-1 text-center">
            <Suspense fallback={null}>
              <Personal event={event} searchParams={searchParams}>
                {(_, guest) =>
                  guest.badLink ? (
                    <div role="alert" className="mb-4 grid gap-3 rounded-2xl border border-destructive/30 bg-destructive/5 p-4">
                      <p className="font-medium text-destructive">{t("rsvp.errors.notFound")}</p>
                      {contactButtons}
                    </div>
                  ) : (
                    guest.name && <p className={latin ? "font-heading text-2xl" : "text-lg"}>{t("dear", { name: guest.name })}</p>
                  )
                }
              </Personal>
            </Suspense>
            <p className={eyebrow}>{t("invited")}</p>
            <h1 id="guest-title" tabIndex={-1} className={`font-heading outline-none ${latin ? "text-4xl leading-tight" : "text-3xl leading-snug"}`}>{event.title}</h1>
            {next && (
              <BigCountdown
                at={next.startsAt.getTime()}
                labels={{ title: t("countdown.title", { name: name(next) }), days: t("countdown.days"), hours: t("countdown.hours"), minutes: t("countdown.minutes") }}
              />
            )}
            {event.rsvpDeadline && (
              <p className="text-sm text-muted-foreground">{t("replyBy", { date: dateFmt.format(event.rsvpDeadline) })}</p>
            )}
          </div>
        </header>

        <Suspense fallback={null}>
          <Rsvp event={event} locale={locale} searchParams={searchParams} />
        </Suspense>

        {page.sections
          .filter((s) => s.visible)
          .map((s) => {
            const frame = (fns: Fn[], guest: Guest) => {
              const body = content[s.key](fns, guest);
              return body ? (
                <section aria-labelledby={`s-${s.key}`} className="grid gap-4">
                  <div className="grid justify-items-center gap-2">
                    <h2 id={`s-${s.key}`} className={`text-center font-heading ${latin ? "text-3xl" : "text-2xl"}`}>
                      {s.title || t(`sections.${s.key}`)}
                    </h2>
                    <span aria-hidden className="h-px w-10 bg-edge" />
                  </div>
                  {body}
                </section>
              ) : null;
            };
            // These three depend on which functions the household is invited to, so they resolve per request.
            const perGuest = s.key === "schedule" || s.key === "venue" || s.key === "dressCode";
            return <Fragment key={s.key}>{perGuest ? personal(frame) : frame(event.functions, { name: null, token: null, badLink: false })}</Fragment>;
          })}
      </main>
      {event.branding && (
        // Every guest of a free event sees where the invitation came from: the product's main way of being found.
        <footer className="mx-auto grid max-w-md justify-items-center gap-2 px-6 pt-4 pb-10 text-center text-sm text-muted-foreground">
          <span aria-hidden className="mb-2 h-px w-10 bg-edge" />
          <a
            href={`/start?type=${event.type}${event.branding.templateKey ? `&tpl=${event.branding.templateKey}` : ""}&ref=${encodeURIComponent(`invite:${event.slug}`)}`}
            className="btn btn-secondary h-auto min-h-11 gap-2 px-4"
          >
            <LogoMark className="h-5 w-6" />
            {event.branding.templateKey ? t("loveDesign") : t("createOwn")}
          </a>
          <p className="text-xs">{t("madeWith", { app: tApp("name") })}</p>
        </footer>
      )}
    </div>
  );
}
