import { ClientMessages } from "@/i18n/client-messages";

// Client components in this section only get the messages they use.
export default function Layout({ children }: LayoutProps<"/dashboard/events/[eventId]/rsvps">) {
  return <ClientMessages namespaces={["rsvpSettings", "rsvpDashboard.reminders"]}>{children}</ClientMessages>;
}
