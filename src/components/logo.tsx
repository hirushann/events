import Link from "next/link";
import { useTranslations } from "next-intl";
import { LogoMark } from "@/components/logo-mark";
import type { MarkTone } from "@/lib/brand";
import { cn } from "@/lib/utils";

export { LogoMark };

/** The name with its ampersand in the brand's colour: pink on light, Flame on pink or plum, plain in print. A name without one renders as is. */
export function BrandName({ name, tone = "light" }: { name: string; tone?: MarkTone }) {
  const [first, ...rest] = name.split(" & ");
  return (
    <>
      {first}
      {rest.map((part) => (
        <span key={part}>
          {" "}
          <span className={tone === "light" ? "text-nelum" : tone === "dark" ? "text-flame" : undefined}>&amp;</span> {part}
        </span>
      ))}
    </>
  );
}

/** Mark + app name (from `app.name`), linking home unless `href` is null. */
export function Logo({ href = "/", className, tone }: { href?: string | null; className?: string; tone?: MarkTone }) {
  const t = useTranslations("app");
  const body = (
    <>
      <LogoMark tone={tone} />
      <span className="font-heading text-2xl leading-none whitespace-nowrap">
        <BrandName name={t("name")} tone={tone} />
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
