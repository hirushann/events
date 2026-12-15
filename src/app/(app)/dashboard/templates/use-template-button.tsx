"use client";

import { ask } from "@/components/confirm";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { useErrorText } from "@/components/form";
import { Button } from "@/components/ui/button";
import { chooseTemplate } from "../events/[eventId]/design/actions";

export function UseTemplateButton({ eventId, templateId, confirmReplace, label, primary }: { eventId: string; templateId: string; confirmReplace: boolean; label?: string; primary?: boolean }) {
  const t = useTranslations("design");
  const errorText = useErrorText();
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();

  return (
    <>
      <Button
        variant={primary ? "default" : "outline"}
        size={primary ? "lg" : "default"}
        pending={pending}
        onClick={async () =>
          (!confirmReplace || (await ask(t("confirmReplace"), t("confirmReplaceYes"), true))) &&
          startTransition(async () => {
            const res = await chooseTemplate(eventId, templateId); // redirects to the editor
            if (!res.ok) setError(errorText(res.error));
          })
        }
      >
        {label ?? t("use")}
      </Button>
      {error && <p role="alert" className="text-base text-destructive">{error}</p>}
    </>
  );
}
