"use client";

import { usePathname, useRouter } from "next/navigation";
import { useTransition } from "react";
import { useErrorTexts } from "./error-text";

// Guest pages: anything that breaks while the page is open (most often a dropped connection in WhatsApp's browser)
// shows this in the guest's language instead of a blank "Application error", with a way to try again.
export default function GuestError({ reset }: { error: Error; reset: () => void }) {
  const texts = useErrorTexts();
  const lang = usePathname().split("/")[3]; // /e/<slug>/<lang>
  const t = texts[lang ?? ""] ?? texts.en;
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  if (!t) return null;
  return (
    <main lang={lang && texts[lang] ? lang : "en"} className="grid min-h-dvh place-items-center bg-alabaster p-6 text-center">
      <div className="grid max-w-sm gap-3">
        <h1 className="font-heading text-3xl font-medium">{t.title}</h1>
        <p className="text-base">{t.body}</p>
        <button
          type="button"
          className="btn btn-primary btn-lg justify-self-center"
          disabled={pending}
          onClick={() =>
            startTransition(() => {
              router.refresh();
              reset();
            })
          }
        >
          {t.retry}
        </button>
      </div>
    </main>
  );
}
