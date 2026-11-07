import { ClientMessages } from "@/i18n/client-messages";

export default function Layout({ children }: LayoutProps<"/forgot-password">) {
  return <ClientMessages namespaces={["login"]}>{children}</ClientMessages>;
}
