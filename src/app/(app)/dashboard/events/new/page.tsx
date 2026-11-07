import { getTranslations } from "next-intl/server";
import { CreateEventWizard } from "./wizard";

export default async function NewEventPage() {
  const t = await getTranslations("wizard");
  return (
    <>
      <h1 className="mb-6 text-2xl font-semibold">{t("title")}</h1>
      <CreateEventWizard />
    </>
  );
}
