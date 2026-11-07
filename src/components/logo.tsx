import Link from "next/link";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";

// shortcut: placeholder mark (an envelope with a heart). Swap this SVG, src/app/icon.svg and the OG image for the real brand.
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden className={cn("size-7 shrink-0", className)}>
      <rect width="32" height="32" rx="8" fill="#9f4a5a" />
      <path d="M7 11h18v11a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1z" fill="#fff8f8" />
      <path d="m7 11 9 7 9-7" fill="none" stroke="#9f4a5a" strokeWidth="1.5" strokeLinejoin="round" />
      <path d="M16 9.5c-.9-1.6-3.4-1.3-3.4.7 0 1.4 1.7 2.5 3.4 3.8 1.7-1.3 3.4-2.4 3.4-3.8 0-2-2.5-2.3-3.4-.7z" fill="#e8a0ad" />
    </svg>
  );
}

/** Mark + app name (from `app.name`), linking home unless `href` is null. */
export function Logo({ href = "/", className }: { href?: string | null; className?: string }) {
  const t = useTranslations("app");
  const body = (
    <>
      <LogoMark />
      <span className="font-semibold">{t("name")}</span>
    </>
  );
  return href === null ? (
    <span className={cn("flex items-center gap-2", className)}>{body}</span>
  ) : (
    <Link href={href} className={cn("flex items-center gap-2 rounded-md", className)}>
      {body}
    </Link>
  );
}
