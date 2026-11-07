import { useTranslations } from "next-intl";

export function RsvpBar({ responded, total }: { responded: number; total: number }) {
  const t = useTranslations("events");
  const label = t("rsvpProgress", { responded, total });
  return (
    <div className="grid gap-1.5">
      <div
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={responded}
        className="h-2 overflow-hidden rounded-full bg-muted"
      >
        <div className="h-full rounded-full bg-primary" style={{ width: `${total ? (responded / total) * 100 : 0}%` }} />
      </div>
      <p className="text-xs text-muted-foreground">{label}</p>
    </div>
  );
}
