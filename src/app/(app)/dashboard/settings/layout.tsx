import { ClientMessages } from "@/i18n/client-messages";

// The account forms use `account.*` labels and `login.errors.*` messages.
export default function Layout({ children }: LayoutProps<"/dashboard/settings">) {
  return <ClientMessages namespaces={["account", "login"]}>{children}</ClientMessages>;
}
