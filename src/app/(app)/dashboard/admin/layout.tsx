import { ClientMessages } from "@/i18n/client-messages";
import { prototypeMode } from "@/lib/flags";
import { requirePlatformAdmin } from "@/server/admin";
import { AdminHeading } from "./heading";
import { AdminTabs } from "./tabs";

// Its sections are in the sidebar (under Admin) on a computer and in a tab strip on phones.
// The platform admin's area: everyone else gets a 404 before any of it renders (each page checks again, because a
// layout is not re-run on navigation). Client components in this section only get the messages they use.
export default async function Layout({ children }: LayoutProps<"/dashboard/admin">) {
  await requirePlatformAdmin();
  return (
    <ClientMessages namespaces={["admin", "functions.picker"]}>
      <div data-wide className="grid w-full gap-6">
        <AdminHeading />
        <AdminTabs settings={!prototypeMode()} />
        {children}
      </div>
    </ClientMessages>
  );
}
