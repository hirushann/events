import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

/**
 * A page's `generateMetadata` that names the tab after one message: `export const generateMetadata = pageTitle("nav", "events")`.
 * The root layout adds the site name ("Events · Lotus & Lamp"); inside an event its layout adds the event's name too.
 */
export const pageTitle = (namespace: string, key: string) => async (): Promise<Metadata> => {
  const t = await getTranslations(namespace as never);
  return { title: (t as unknown as (key: string) => string)(key) };
};
