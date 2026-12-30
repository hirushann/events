import { pageTitle } from "@/lib/page-title";
import { requirePlatformAdmin } from "@/server/admin";
import { getSettings } from "@/server/settings";
import { SiteForm } from "../control-forms";

export const generateMetadata = pageTitle("admin", "nav.site");

/** Site-wide switches: where hosts reach support, and whether new accounts can be created. */
export default async function AdminSitePage() {
  await requirePlatformAdmin();
  const settings = await getSettings();
  return (
    <SiteForm
      initial={{ whatsapp: settings.support?.whatsapp ?? "", email: settings.support?.email ?? "", signupsOpen: settings.signupsOpen }}
      fallback={settings.support ? { whatsapp: "", email: "" } : { whatsapp: process.env.SUPPORT_WHATSAPP?.trim() ?? "", email: process.env.SUPPORT_EMAIL?.trim() ?? "" }}
    />
  );
}
