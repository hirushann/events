import { redirect } from "next/navigation";
import { pageTitle } from "@/lib/page-title";

export const generateMetadata = pageTitle("nav", "templates");

// Old "change template" URL: picking a template now always makes a new design.
export default async function ChangeTemplatePage({ params }: PageProps<"/dashboard/events/[eventId]/design/templates">) {
  const { eventId } = await params;
  redirect(`/dashboard/events/${eventId}/design?new=1`);
}
