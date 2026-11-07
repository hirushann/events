import { ClientMessages } from "@/i18n/client-messages";

// Client components in this section only get the messages they use.
export default function Layout({ children }: LayoutProps<"/dashboard/events/[eventId]/messages">) {
  return <ClientMessages namespaces={["messages"]}>{children}</ClientMessages>;
}
