import { getTranslations } from "next-intl/server";
import { utcToZoned } from "@/lib/datetime";
import { requireEventAccess } from "@/server/access";
import { CEREMONY_TYPES } from "@/lib/events";
import { changeSlug, deleteEvent, renameEvent, setCeremony, setDailySummary, setEventPassword, setRsvpDeadline } from "../../actions";
import { CeremonySetting, DeleteEventButton, SettingForm, SlugForm, ToggleSetting } from "./forms";

export default async function EventSettingsPage({ params }: PageProps<"/dashboard/events/[eventId]/settings">) {
  const { eventId } = await params;
  const { event, role } = await requireEventAccess(eventId, "COHOST");
  const t = await getTranslations("eventSettings");
  const id = event.id;

  const section = (key: "general" | "access" | "notifications", children: React.ReactNode) => (
    <section className="grid gap-6 rounded-2xl border bg-card p-6 shadow-xs md:grid-cols-[14rem_1fr] md:gap-10" aria-labelledby={`settings-${key}`}>
      <div className="grid content-start gap-1">
        <h2 id={`settings-${key}`} className="text-lg font-semibold">
          {t(`sections.${key}`)}
        </h2>
        <p className="text-sm text-muted-foreground">{t(`sections.${key}Hint`)}</p>
      </div>
      <div className="grid max-w-lg gap-8">{children}</div>
    </section>
  );

  return (
    <div className="mx-auto grid w-full max-w-4xl gap-5">
      {section(
        "general",
        <>
          <SettingForm action={renameEvent.bind(null, id)} name="title" label={t("title")} defaultValue={event.title} />
          <SlugForm action={changeSlug.bind(null, id)} current={event.slug} />
          {CEREMONY_TYPES.includes(event.type) && <CeremonySetting action={setCeremony.bind(null, id)} current={event.ceremony ?? ""} />}
        </>,
      )}
      {section(
        "access",
        <>
          <SettingForm
            action={setEventPassword.bind(null, id)}
            name="password"
            type="password"
            label={t("password")}
            hint={`${t(event.passwordHash ? "passwordOn" : "passwordOff")} ${t("passwordHint")}`}
            defaultValue=""
            clearOnSuccess
          />
          <SettingForm
            action={setRsvpDeadline.bind(null, id)}
            name="rsvpDeadline"
            type="date"
            label={t("deadline")}
            hint={t("deadlineHint")}
            defaultValue={event.rsvpDeadline ? utcToZoned(event.rsvpDeadline, event.timezone).slice(0, 10) : ""}
          />
        </>,
      )}
      {section(
        "notifications",
        <ToggleSetting action={setDailySummary.bind(null, id)} label={t("dailySummary")} hint={t("dailySummaryHint")} defaultChecked={event.dailySummary} />,
      )}
      {role === "OWNER" && <DeleteEventButton action={deleteEvent.bind(null, id)} title={event.title} />}
    </div>
  );
}
