"use client";

import { Eye, Globe, Undo2 } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { useErrorText } from "@/components/form";
import { Button, buttonVariants } from "@/components/ui/button";
import { setPublished } from "../actions";

/** Event header: preview the guest page (works for drafts) and publish / take back to draft. */
export function PublishControls({
  eventId,
  published,
  canPublish,
  needsPlan,
  previewUrl,
}: {
  eventId: string;
  published: boolean;
  canPublish: boolean;
  /** Unpaid event with payments switched on: Publish leads to the plan page instead. */
  needsPlan: boolean;
  previewUrl: string;
}) {
  const t = useTranslations("event.publish");
  const errorText = useErrorText();
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();

  const run = (on: boolean) => {
    if (!on && !confirm(t("confirmUnpublish"))) return;
    startTransition(async () => {
      const res = await setPublished(eventId, on);
      setError(res.ok ? undefined : errorText(res.error));
    });
  };

  return (
    <div className="grid justify-items-end gap-1">
      <div className="flex flex-wrap gap-2">
        <a href={previewUrl} target="_blank" rel="noopener" className={buttonVariants({ variant: "outline", size: "lg" })}>
          <Eye aria-hidden /> {t("preview")}
        </a>
        {canPublish &&
          (published ? (
            <Button variant="ghost" size="lg" disabled={pending} onClick={() => run(false)}>
              <Undo2 aria-hidden /> {t("unpublish")}
            </Button>
          ) : needsPlan ? (
            <Link href={`/dashboard/events/${eventId}/plan`} className={buttonVariants({ size: "lg" })}>
              <Globe aria-hidden /> {t("choosePlan")}
            </Link>
          ) : (
            <Button size="lg" disabled={pending} onClick={() => run(true)}>
              <Globe aria-hidden /> {t("publish")}
            </Button>
          ))}
      </div>
      {!published && <p className="max-w-xs text-right text-xs text-muted-foreground">{t(needsPlan ? "planHint" : "draftHint")}</p>}
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    </div>
  );
}
