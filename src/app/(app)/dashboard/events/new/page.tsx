import { connection } from "next/server";
import { getTranslations } from "next-intl/server";
import { wizardPrefill } from "@/lib/events";
import { db } from "@/server/db";
import { CreateEventWizard } from "./wizard";

export default async function NewEventPage({ searchParams }: PageProps<"/dashboard/events/new">) {
  const t = await getTranslations("wizard");
  const prefill = wizardPrefill(await searchParams);
  await connection(); // the template lookup below reads the database per request
  const template = prefill.template ? await db.template.findFirst({ where: { key: prefill.template, isActive: true }, select: { name: true } }) : null;
  return (
    <>
      <h1 className="mb-6 text-4xl font-semibold">{t("title")}</h1>
      <CreateEventWizard prefill={{ ...prefill, template: template ? prefill.template : undefined }} templateName={template?.name} />
    </>
  );
}
