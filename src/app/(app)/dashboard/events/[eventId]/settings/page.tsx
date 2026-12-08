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

  return (
    <div className="grid max-w-lg gap-10">
      <SettingForm action={renameEvent.bind(null, id)} name="title" label={t("title")} defaultValue={event.title} />
      <SlugForm action={changeSlug.bind(null, id)} current={event.slug} />
      {CEREMONY_TYPES.includes(event.type) && <CeremonySetting action={setCeremony.bind(null, id)} current={event.ceremony ?? ""} />}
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
      <ToggleSetting
        action={setDailySummary.bind(null, id)}
        label={t("dailySummary")}
        hint={t("dailySummaryHint")}
        defaultChecked={event.dailySummary}
      />
      {role === "OWNER" && <DeleteEventButton action={deleteEvent.bind(null, id)} title={event.title} />}
    </div>
  );
}
