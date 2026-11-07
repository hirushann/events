import { readGuestPage } from "@/lib/guest-page";
import { requireEventAccess } from "@/server/access";
import { uploadsAvailable } from "@/server/local-uploads";
import { GuestPageEditor } from "./editor";

export default async function GuestPageSettings({ params }: PageProps<"/dashboard/events/[eventId]/guest-page">) {
  const { eventId } = await params;
  const { event } = await requireEventAccess(eventId, "COHOST");
  return (
    <GuestPageEditor eventId={event.id} slug={event.slug} initial={readGuestPage(event.page)} canUpload={uploadsAvailable()} />
  );
}
