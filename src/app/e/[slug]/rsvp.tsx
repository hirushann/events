import { connection } from "next/server";
import { getTranslations } from "next-intl/server";
import { googleCalendarUrl } from "@/lib/calendar";
import { clockTime, longDate } from "@/lib/datetime";
import { INTL_LOCALE } from "@/lib/design/data";
import { functionName, guestPath } from "@/lib/guest-page";
import { maxPeople, rsvpClosed } from "@/lib/rsvp";
import type { Locale } from "@/i18n/config";
import type { GuestEvent } from "@/server/guest";
import { loadRsvp } from "@/server/rsvp";
import { startOpenRsvp, submitRsvp } from "./actions";
import { OpenRsvpForm, RsvpForm } from "./rsvp-form";
import { appUrl } from "@/lib/app-url";

const ERRORS = ["questionRequired", "answerAll", "tooManyGuests", "nameRequired", "rateLimited", "closed", "invalid", "notFound", "generic", "required", "invalidPhone", "notPublished", "alreadyInvited"] as const;

/** RSVP block: the household's form on a personal link, the name+phone form on an open link, else nothing. Per request. */
export async function RsvpSection({ event, locale, token }: { event: GuestEvent; locale: Locale; token: unknown }) {
  await connection(); // per request on purpose: the deadline check reads the current time
  const t = await getTranslations({ locale, namespace: "guest.rsvp" });
  const closed = rsvpClosed(event.rsvpDeadline);
  const errors = Object.fromEntries(ERRORS.map((e) => [e, t(`errors.${e}`)]));
  const state = await loadRsvp(event.id, token);

  if (!state) {
    if (closed) return null;
    // No valid personal link: say so, instead of a page with no way to reply and no reason why.
    if (!event.openRsvp || token) {
      return (
        <section aria-labelledby="rsvp-title" id="rsvp" className="grid scroll-mt-4 gap-4 text-center">
          <h2 id="rsvp-title" className="font-heading text-4xl font-medium">{t("title")}</h2>
          <p className="mx-auto max-w-md rounded-2xl border border-brass/30 bg-white px-5 py-4">{token ? t("badLink") : t("needLink")}</p>
        </section>
      );
    }
    return (
      <OpenRsvpForm
        action={startOpenRsvp.bind(null, event.slug)}
        labels={{ title: t("title"), intro: t("open.intro"), name: t("open.name"), phone: t("open.phone"), submit: t("open.submit"), errors }}
      />
    );
  }

  const intl = INTL_LOCALE[locale];
  const deadline = event.rsvpDeadline && longDate(event.rsvpDeadline, event.timezone, intl, false);
  const pageUrl = `${appUrl()}${guestPath(event.slug, locale, event.languages)}`;
  const couple = event.type === "WEDDING" || event.type === "ENGAGEMENT";
  const functions = event.functions
    .filter((f) => state.functionIds.includes(f.id))
    .map((f) => {
      const location = [f.venueName, f.venueAddress].filter(Boolean).join(", ");
      return {
        id: f.id,
        name: functionName(f, locale),
        when: `${longDate(f.startsAt, event.timezone, intl, false)}, ${clockTime(f.startsAt, event.timezone, intl)}`,
        google: googleCalendarUrl(event.title, { id: f.id, name: functionName(f, locale), startsAt: f.startsAt, endsAt: f.endsAt, location }, pageUrl),
      };
    });
  const max = maxPeople(state.household);

  return (
    <RsvpForm
      action={submitRsvp.bind(null, event.slug, token)}
      people={state.people}
      functions={functions}
      questions={state.questions}
      context={{ seatCap: state.household.seatCap, plusOne: state.household.plusOne }}
      replied={state.replied}
      note={state.note}
      latin={locale === "en"}
      closed={closed}
      icsUrl={`/e/${event.slug}/calendar?t=${encodeURIComponent(String(token))}&l=${locale}`}
      labels={{
        title: t("title"),
        intro: t("intro"),
        everyone: t("everyone"),
        nobodyComing: t("nobodyComing"),
        attending: t("attending"),
        declined: t("declined"),
        addGuest: state.household.plusOne && max - state.people.length === 1 ? t("addPlusOne") : t("addGuest"),
        guestName: t("guestName"),
        remove: t("remove"),
        seatsLeft: Array.from({ length: max + 1 }, (_, n) => t("seatsLeft", { count: n })),
        submit: t("submit"),
        sending: t("sending"),
        thanks: t("thanks"),
        note: t(couple ? "blessing" : "note"),
        noteHint: t("noteHint"),
        yourNote: t("yourNote"),
        summary: t("summary"),
        nobody: t("nobody"),
        change: t("change"),
        changeUntil: deadline ? t("changeUntil", { date: deadline }) : "",
        calendar: t("calendar"),
        ics: t("ics"),
        google: t("google"),
        yes: t("yes"),
        no: t("no"),
        required: t("requiredMark"),
        closed: t("closed"),
        errors,
      }}
    />
  );
}
