"use client";

import { ask } from "@/components/confirm";
import { toast } from "@/components/toast";
import { Dialog } from "@base-ui/react/dialog";
import { CircleCheck, Download, Eye, Globe, MessageCircle, Undo2, Users } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { Suspense, useEffect, useState, useTransition } from "react";
import { CopyButton } from "@/components/copy-button";
import { useErrorText } from "@/components/form";
import { Button, buttonVariants } from "@/components/ui/button";
import { setPublished, type Published } from "../actions";

/**
 * Event header: preview the guest page (works for drafts) and publish / take back to draft.
 * Publishing asks first (and says so when there are no guests yet), then shows the live link to send.
 */
export function PublishControls({
  eventId,
  slug,
  published,
  canPublish,
  needsPlan,
  planFrom,
  hasGuests,
  missing,
  previewUrl,
}: {
  eventId: string;
  slug: string;
  published: boolean;
  canPublish: boolean;
  /** Unpaid event with payments switched on: Publish leads to the plan page instead. */
  needsPlan: boolean;
  /** The lowest plan's price, formatted: said up front so the cost is never a surprise at the end. */
  planFrom: string;
  hasGuests: boolean;
  /** Guest page details still empty: the dialog suggests filling them in first. */
  missing: ("welcome" | "dressCode" | "contact")[];
  previewUrl: string;
}) {
  const t = useTranslations("event.publish");
  const errorText = useErrorText();
  const [error, setError] = useState<string>();
  const [errorKey, setErrorKey] = useState<string>();
  const [pending, startTransition] = useTransition();
  // "confirm": asking before publishing. A Published value: it went live, show the link.
  const [dialog, setDialog] = useState<"confirm" | Published | null>(null);
  const live = dialog && dialog !== "confirm" ? dialog : null;

  const router = useRouter();
  const ready = canPublish && !published && !needsPlan;

  const unpublish = async () => {
    if (!(await ask(t("confirmUnpublish"), t("unpublish")))) return;
    startTransition(async () => {
      const res = await setPublished(eventId, false);
      setError(res.ok ? undefined : errorText(res.error));
      if (!res.ok) return;
      toast(t("unpublished"), {
        action: {
          label: t("undo"),
          run: () =>
            startTransition(async () => {
              const back = await setPublished(eventId, true);
              toast(back.ok ? t("republished") : errorText(back.error)!, { tone: back.ok ? "ok" : "error" });
            }),
        },
      });
    });
  };
  const publish = () =>
    startTransition(async () => {
      const res = await setPublished(eventId, true);
      if (res.ok && res.data) return setDialog(res.data);
      setDialog(null);
      setErrorKey(res.ok ? undefined : res.error);
      setError(res.ok ? undefined : errorText(res.error));
    });

  return (
    <>
    {/* ?publish=1 (from "Publish now" links on other tabs and the Plan page) opens the confirm dialog. */}
    <Suspense fallback={null}>
      <OpenFromUrl onOpen={() => (ready ? setDialog("confirm") : needsPlan && !published ? router.push(`/dashboard/events/${eventId}/plan`) : undefined)} />
    </Suspense>
    <div className="grid justify-items-end gap-1">
      <div className="flex flex-wrap gap-2">
        <a href={previewUrl} target="_blank" rel="noopener" className={buttonVariants({ variant: "outline", size: "lg" })}>
          <Eye aria-hidden /> {t("preview")}
        </a>
        {canPublish &&
          (published ? (
            <Button variant="ghost" size="lg" pending={pending} onClick={unpublish}>
              <Undo2 aria-hidden /> {t("unpublish")}
            </Button>
          ) : needsPlan ? (
            <Link href={`/dashboard/events/${eventId}/plan`} className={buttonVariants({ size: "lg" })}>
              <Globe aria-hidden /> {t("choosePlan")}
            </Link>
          ) : (
            <Button size="lg" disabled={pending} onClick={() => (setError(undefined), setDialog("confirm"))}>
              <Globe aria-hidden /> {t("publish")}
            </Button>
          ))}
      </div>
      {!published && <p className="max-w-xs text-right text-sm text-muted-foreground group-has-[[data-designer]]/event:hidden">{needsPlan ? t("planHint", { price: planFrom }) : t("draftHint")}</p>}
      {error && <p role="alert" className="max-w-sm text-right text-base text-destructive">{error}</p>}
      {(errorKey === "planOutgrown" || errorKey === "planRequired") && (
        <Link href={`/dashboard/events/${eventId}/plan`} className="text-base font-medium text-primary underline underline-offset-4">
          {t("choosePlan")}
        </Link>
      )}

      <Dialog.Root open={dialog !== null} onOpenChange={(open) => !open && !pending && setDialog(null)}>
        <Dialog.Portal>
          <Dialog.Backdrop className="fixed inset-0 z-50 bg-ink/40 backdrop-blur-[2px] transition-opacity data-ending-style:opacity-0 data-starting-style:opacity-0" />
          <Dialog.Popup className="fixed top-1/2 left-1/2 z-50 grid max-h-[calc(100dvh-2rem)] w-[min(28rem,calc(100vw-2rem))] -translate-x-1/2 -translate-y-1/2 gap-4 overflow-y-auto rounded-2xl border bg-card p-6 shadow-2xl transition-all data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0">
            {live ? (
              <>
                <div className="grid justify-items-center gap-2 text-center">
                  <CircleCheck className="size-10 text-success" aria-hidden />
                  <Dialog.Title className="font-heading text-3xl font-semibold">{t("liveTitle")}</Dialog.Title>
                  <Dialog.Description className="text-base text-muted-foreground">{t("liveBody")}</Dialog.Description>
                </div>
                <p className="rounded-xl border bg-muted/40 px-3.5 py-2.5 text-center font-medium break-all">{live.link}</p>
                <div className="grid justify-items-center gap-2">
                  {/* eslint-disable-next-line @next/next/no-img-element -- data URL generated on the server */}
                  <img src={live.qr} alt={t("qrAlt")} width={148} height={148} className="rounded-xl border bg-white p-1" />
                  <a href={live.qr} download={`${slug}-qr.png`} className="flex items-center gap-1 text-base text-muted-foreground underline-offset-4 hover:text-foreground hover:underline">
                    <Download className="size-4" aria-hidden /> {t("downloadQr")}
                  </a>
                </div>
                <div className="grid gap-2 sm:grid-cols-2">
                  <CopyButton text={live.link} label={t("copy")} copy={t("copy")} copied={t("copied")} />
                  <a href={`https://wa.me/?text=${encodeURIComponent(live.text)}`} target="_blank" rel="noopener noreferrer" className={buttonVariants({ size: "lg" })}>
                    <MessageCircle aria-hidden /> {t("whatsapp")}
                  </a>
                </div>
                <div className="flex flex-wrap justify-between gap-2 border-t pt-4">
                  <Link href={`/dashboard/events/${eventId}/${hasGuests ? "share" : "guests"}`} onClick={() => setDialog(null)} className={buttonVariants({ variant: "outline", size: "lg" })}>
                    <Users aria-hidden /> {hasGuests ? t("sendPersonal") : t("addGuests")}
                  </Link>
                  <Dialog.Close render={<Button variant="ghost" size="lg" />}>{t("done")}</Dialog.Close>
                </div>
              </>
            ) : (
              <>
                <Dialog.Title className="font-heading text-3xl font-semibold">{t(hasGuests ? "confirmTitle" : "noGuestsTitle")}</Dialog.Title>
                <Dialog.Description className="text-muted-foreground">{t(hasGuests ? "confirmBody" : "noGuestsBody")}</Dialog.Description>
                {missing.length > 0 && (
                  <div className="grid gap-2 rounded-xl border border-brass/40 bg-paper p-3.5 text-base">
                    <p className="font-medium">{t("missingTitle")}</p>
                    <ul className="grid list-disc gap-0.5 pl-5">
                      {missing.map((m) => (
                        <li key={m}>{t(`missing.${m}`)}</li>
                      ))}
                    </ul>
                    <Link href={`/dashboard/events/${eventId}/guest-page`} onClick={() => setDialog(null)} className="justify-self-start font-medium text-primary underline underline-offset-4">
                      {t("missingLink")}
                    </Link>
                  </div>
                )}
                <div className="flex flex-wrap justify-end gap-2">
                  <Dialog.Close render={<Button variant="ghost" size="lg" disabled={pending} />}>{t("cancel")}</Dialog.Close>
                  {!hasGuests && (
                    <Link href={`/dashboard/events/${eventId}/guests`} onClick={() => setDialog(null)} className={buttonVariants({ variant: "outline", size: "lg" })}>
                      <Users aria-hidden /> {t("addGuestsFirst")}
                    </Link>
                  )}
                  <Button size="lg" pending={pending} onClick={publish}>
                    {!pending && <Globe aria-hidden />} {pending ? t("publishing") : hasGuests ? t("publishNow") : t("publishAnyway")}
                  </Button>
                </div>
              </>
            )}
          </Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
    </>
  );
}

// Reads ?publish=1 whenever the URL changes (this layout stays mounted across tabs), then drops it from the URL.
function OpenFromUrl({ onOpen }: { onOpen: () => void }) {
  const params = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();
  const wanted = params.get("publish") === "1";
  useEffect(() => {
    if (!wanted) return;
    const rest = new URLSearchParams(params);
    rest.delete("publish");
    router.replace(rest.size ? `${pathname}?${rest}` : pathname, { scroll: false });
    onOpen();
  }, [wanted]); // eslint-disable-line react-hooks/exhaustive-deps -- once per arrival with ?publish=1
  return null;
}
