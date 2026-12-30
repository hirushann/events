"use client";

import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { ADMIN_NAV, adminActive } from "./nav-items";

/** The page title: "Admin" on the overview, the section's name inside one, so each screen says where you are. */
export function AdminHeading() {
  const t = useTranslations("admin");
  const pathname = usePathname();
  const section = ADMIN_NAV.find((item) => item.path !== "" && adminActive(pathname, item.path));
  return <h1 className="text-4xl">{section ? t(`nav.${section.key}`) : t("heading")}</h1>;
}
