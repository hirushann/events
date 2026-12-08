"use client";

import { Check, Copy, Download, ExternalLink, MessageCircle, Users } from "lucide-react";
import { useTranslations } from "next-intl";
import { EmptyState } from "@/components/empty-state";
import { useState } from "react";
import { Select } from "@/components/form";
import { Button, buttonVariants } from "@/components/ui/button";
import { whatsappNumber } from "@/lib/guest-page";

type Message = { name: string; link: string; text: string };
type Household = { id: string; name: string; phone: string | null; url: string; text: string };

const waLink = (text: string, phone?: string | null) =>
  `https://wa.me/${phone ? whatsappNumber(phone) : ""}?text=${encodeURIComponent(text)}`;

function CopyButton({ text, label }: { text: string; label: string }) {
  const t = useTranslations("share");
  const [copied, setCopied] = useState(false);
  return (
    <Button
      variant="outline"
      size="lg"
      aria-label={`${t("copy")}: ${label}`}
      onClick={async () => {
        await navigator.clipboard.writeText(text);
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
      }}
    >
      {copied ? <Check aria-hidden /> : <Copy aria-hidden />}
      <span aria-live="polite">{copied ? t("copied") : t("copy")}</span>
    </Button>
  );
}

export function SharePanel({
  slug,
  languages,
  messages,
  qr,
  households,
  isProtected,
}: {
  slug: string;
  languages: string[];
  messages: Record<string, Message>;
  qr: string;
  households: Household[];
  isProtected: boolean;
}) {
  const t = useTranslations("share");
  const [lang, setLang] = useState(languages[0]);
  const msg = messages[lang];

  return (
    <div className="grid max-w-3xl gap-10">
      <section className="grid gap-3">
        <h2 className="font-semibold">{t("link")}</h2>
        {languages.length > 1 && (
          <label className="grid max-w-xs gap-1.5 text-sm font-medium">
            {t("messageLanguage")}
            <Select value={lang} onChange={(e) => setLang(e.target.value)}>
              {languages.map((l) => (
                <option key={l} value={l}>
                  {messages[l].name}
                </option>
              ))}
            </Select>
          </label>
        )}
        <p className="rounded-lg border bg-muted/40 px-3 py-2 text-sm break-all">{msg.link}</p>
        <div className="flex flex-wrap gap-2">
          <CopyButton text={msg.link} label={t("link")} />
          <a href={waLink(msg.text)} target="_blank" rel="noopener noreferrer" className={buttonVariants({ size: "lg" })}>
            <MessageCircle aria-hidden /> {t("whatsapp")}
          </a>
          <a href={msg.link} target="_blank" rel="noopener noreferrer" className={buttonVariants({ variant: "ghost", size: "lg" })}>
            <ExternalLink aria-hidden /> {t("open")}
          </a>
        </div>
        {isProtected && <p className="text-sm text-muted-foreground">{t("protectedNote")}</p>}
      </section>

      <section className="grid justify-items-start gap-3">
        <h2 className="font-semibold">{t("qr")}</h2>
        <p className="text-sm text-muted-foreground">{t("qrHint")}</p>
        {/* eslint-disable-next-line @next/next/no-img-element -- data URL generated on the server */}
        <img src={qr} alt={`${t("qr")}: ${messages[languages[0]].link}`} width={200} height={200} className="rounded-lg border" />
        <a href={qr} download={`${slug}-qr.png`} className={buttonVariants({ variant: "outline", size: "lg" })}>
          <Download aria-hidden /> {t("downloadQr")}
        </a>
      </section>

      <section className="grid gap-3">
        <h2 className="font-semibold">{t("personal")}</h2>
        <p className="text-sm text-muted-foreground">{t("personalHint")}</p>
        {households.length === 0 ? (
          <EmptyState icon={Users} body={t("noHouseholds")} className="py-8" />
        ) : (
          <ul className="divide-y rounded-xl border">
            {households.map((h) => (
              <li key={h.id} className="flex flex-wrap items-center gap-2 p-3">
                <span className="min-w-40 flex-1 font-medium">{h.name}</span>
                <CopyButton text={h.url} label={h.name} />
                <a
                  href={waLink(h.text, h.phone)}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`${t("whatsapp")}: ${h.name}`}
                  className={buttonVariants({ variant: "outline", size: "lg" })}
                >
                  <MessageCircle aria-hidden /> WhatsApp
                </a>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
