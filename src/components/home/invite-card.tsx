import { cn } from "@/lib/utils";

// The home page's sample invitation face and wax seal (drawn in HTML, not a stored design).

// One look only: the designs people can actually choose are the real templates (see SealPreviewer, HeritageSuites).
const theme = { card: "bg-paper text-ink", accent: "text-brass", rule: "border-brass/60", ornament: true };

export const initials = (a: string, b: string) => `${a.trim()[0] ?? ""}${b.trim()[0] ?? ""}`.toUpperCase();

export function InviteFace({
  together,
  names,
  request,
  date,
  nekath,
  venue,
  className,
}: {
  together: string;
  names: string;
  request: string;
  date: string;
  nekath: string;
  venue: string;
  className?: string;
}) {
  return (
    <div className={cn("relative flex h-full w-full flex-col items-center justify-center gap-[0.9em] p-[1.6em] text-center", theme.card, className)}>
      <div aria-hidden className={cn("pointer-events-none absolute inset-[0.7em] border", theme.rule)} />
      {theme.ornament && <Lotus className={cn("h-[1.6em] w-[3.2em]", theme.accent)} />}
      <p className="font-display text-[0.8em] tracking-wide text-stone italic">{together}</p>
      <p className={cn("font-display text-[2.1em] leading-[1.05] font-medium", theme.accent)}>{names}</p>
      <p className="max-w-[16em] font-display text-[0.8em] leading-snug text-stone">{request}</p>
      <div aria-hidden className={cn("w-[4em] border-t", theme.rule)} />
      <p className="font-atelier text-[0.62em] font-medium tracking-[0.2em] uppercase">{date}</p>
      <p className={cn("rounded-full border px-[0.9em] py-[0.25em] font-atelier text-[0.58em] font-medium tracking-[0.14em] uppercase text-brass-deep", theme.rule)}>
        {nekath}
      </p>
      <p className="font-display text-[0.85em] italic">{venue}</p>
    </div>
  );
}

/** Brass wax seal with the couple's initials. */
export function WaxSeal({ letters, className }: { letters: string; className?: string }) {
  return (
    <div
      aria-hidden
      className={cn(
        "grid place-items-center rounded-full bg-[radial-gradient(circle_at_35%_30%,#d9be85,#b69658_45%,#7d6334)] font-display font-semibold text-[#3b2d12] shadow-[inset_0_2px_3px_rgba(255,255,255,0.35),inset_0_-3px_6px_rgba(0,0,0,0.25),0_6px_14px_rgba(23,21,19,0.3)]",
        className,
      )}
    >
      <span className="grid size-[78%] place-items-center rounded-full border border-[#3b2d12]/30">{letters}</span>
    </div>
  );
}

/** A small lotus, the ornament on the traditional cards. */
export function Lotus({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 32" fill="none" stroke="currentColor" strokeWidth="1.2" aria-hidden className={className}>
      <path d="M32 30C26 22 26 10 32 2c6 8 6 20 0 28Z" />
      <path d="M32 30c-8-3-14-11-15-20 8 1 13 8 15 20Z" />
      <path d="M32 30c8-3 14-11 15-20-8 1-13 8-15 20Z" />
      <path d="M32 30C22 30 11 25 6 17c9-2 19 3 26 13Z" />
      <path d="M32 30c10 0 21-5 26-13-9-2-19 3-26 13Z" />
    </svg>
  );
}
