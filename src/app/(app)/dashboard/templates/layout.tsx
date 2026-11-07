import { ClientMessages } from "@/i18n/client-messages";

// Client components in this section only get the messages they use.
export default function Layout({ children }: LayoutProps<"/dashboard/templates">) {
  return <ClientMessages namespaces={["design"]}>{children}</ClientMessages>;
}
