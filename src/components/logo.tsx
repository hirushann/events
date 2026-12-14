import Link from "next/link";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";

// The mark: a lamp flame above a lotus. Keep in step with src/app/icon.svg and src/app/apple-icon.png.
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden className={cn("size-7 shrink-0", className)}>
      <rect width="32" height="32" rx="8" fill="#143d32" />
      <path d="M16 4.6c2 2.6 3 4.3 3 5.8a3 3 0 0 1-6 0c0-1.5 1-3.2 3-5.8z" fill="#c9a961" />
      <path
        d="M14.8 26.4C9.2 25.9 5.6 22.5 5 16.4c5 .7 8.5 3.9 9.8 10zM17.2 26.4c5.6-.5 9.2-3.9 9.8-10-5 .7-8.5 3.9-9.8 10z"
        fill="#faf8f5"
      />
      <path
        d="M16 27c-4.6-3.7-4.6-8.3 0-12.4 4.6 4.1 4.6 8.7 0 12.4z"
        fill="#faf8f5"
        stroke="#143d32"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** The name with its ampersand in brass italic; a name without one renders as is. */
export function BrandName({ name }: { name: string }) {
  const [first, ...rest] = name.split(" & ");
  return (
    <>
      {first}
      {rest.map((part) => (
        <span key={part}>
          {" "}
          <span className="font-medium text-brass italic">&amp;</span> {part}
        </span>
      ))}
    </>
  );
}

/** Mark + app name (from `app.name`), linking home unless `href` is null. */
export function Logo({ href = "/", className }: { href?: string | null; className?: string }) {
  const t = useTranslations("app");
  const body = (
    <>
      <LogoMark />
      <span className="font-heading text-2xl leading-none font-semibold whitespace-nowrap">
        <BrandName name={t("name")} />
      </span>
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
