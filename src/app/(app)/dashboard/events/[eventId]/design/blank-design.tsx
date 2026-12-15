"use client";

import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { useErrorText } from "@/components/form";
import { Button } from "@/components/ui/button";
import { FORMATS, type FormatKey } from "@/lib/design/formats";
import { createBlankDesign } from "./actions";

/** One button per format; each opens a blank design of that size in the brand kit's colours. */
export function BlankDesignButtons({ eventId, formats }: { eventId: string; formats: readonly FormatKey[] }) {
  const t = useTranslations("design");
  const errorText = useErrorText();
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();
  return (
    <>
      <div className="flex flex-wrap gap-2">
        {formats.map((f) => (
          <Button
            key={f}
            variant="outline"
            size="lg"
            disabled={pending}
            onClick={() =>
              startTransition(async () => {
                const res = await createBlankDesign(eventId, f); // redirects to the editor
                if (res && !res.ok) setError(errorText(res.error));
              })
            }
          >
            <span
              aria-hidden
              className="inline-block border border-current"
              style={{ width: (FORMATS[f].width / FORMATS[f].height) * 16, height: 16 }}
            />
            {t(`formats.${f}`)}
          </Button>
        ))}
      </div>
      {error && <p role="alert" className="text-base text-destructive">{error}</p>}
    </>
  );
}
