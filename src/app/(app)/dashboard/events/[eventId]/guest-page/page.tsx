import { guestPath, readGuestPage } from "@/lib/guest-page";
import { requireEventAccess } from "@/server/access";
import { eventLanguages, previewKey } from "@/server/guest";
import { uploadsAvailable } from "@/server/local-uploads";
import { GuestPageEditor } from "./editor";
import { pageTitle } from "@/lib/page-title";

export const generateMetadata = pageTitle("event.tabs", "guestPage");

export default async function GuestPageSettings({ params }: PageProps<"/dashboard/events/[eventId]/guest-page">) {
  const { eventId } = await params;
  const { event } = await requireEventAccess(eventId, "COHOST");
  const languages = eventLanguages(event);
  // The preview key lets the saved page show beside the editor even while the event is a draft.
  const previewUrl = `${guestPath(event.slug, languages[0], languages)}?preview=${previewKey(event.id)}`;
  return <GuestPageEditor eventId={event.id} slug={event.slug} initial={readGuestPage(event.page)} canUpload={uploadsAvailable()} previewUrl={previewUrl} />;
}
