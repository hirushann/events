import { ClientMessages } from "@/i18n/client-messages";

export default function Layout({ children }: LayoutProps<"/reset-password">) {
  return <ClientMessages namespaces={["login"]}>{children}</ClientMessages>;
}
