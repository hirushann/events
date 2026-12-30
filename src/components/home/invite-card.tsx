import { cn } from "@/lib/utils";

// The home page's sample invitation face and wax seal (drawn in HTML, not a stored design).

// One look only: the designs people can actually choose are the real templates (see SealPreviewer, Designs).
const theme = { card: "bg-[#f2ede4] text-[#171513]", accent: "text-[#b69658]", rule: "border-[#b69658]/60", ornament: true };

export const initials = (a: string, b: string) => `${a.trim()[0] ?? ""}${b.trim()[0] ?? ""}`.toUpperCase();

export function InviteFace({
  together,
  names,
  request,
  date,
  pill,
  venue,
  className,
}: {
  together: string;
  names: string;
  request: string;
  date: string;
  /** The time line: "Nekath 9:41 AM" on a wedding card, "From 4:00 PM" on a birthday's. */
  pill: string;
  venue: string;
  className?: string;
}) {
  return (
    <div className={cn("relative flex h-full w-full flex-col items-center justify-center gap-[0.9em] p-[1.6em] text-center", theme.card, className)}>
      <div aria-hidden className={cn("pointer-events-none absolute inset-[0.7em] border", theme.rule)} />
      {theme.ornament && <Lotus className={cn("h-[1.6em] w-[3.2em]", theme.accent)} />}
      <p className="font-card text-[0.8em] tracking-wide text-[#5e5852]">{together}</p>
      <p className={cn("font-card text-[2.1em] leading-[1.05] font-medium", theme.accent)}>{names}</p>
      <p className="max-w-[16em] font-card text-[0.8em] leading-snug text-[#5e5852]">{request}</p>
      <div aria-hidden className={cn("w-[4em] border-t", theme.rule)} />
      <p className="text-[0.62em] font-medium tracking-[0.2em] uppercase">{date}</p>
      <p className={cn("rounded-full border px-[0.9em] py-[0.25em] text-[0.58em] font-medium tracking-[0.14em] uppercase text-[#7a5f24]", theme.rule)}>
        {pill}
      </p>
      <p className="font-card text-[0.85em]">{venue}</p>
    </div>
  );
}

/** Brass wax seal with the hosts' initials. */
export function WaxSeal({ letters, className }: { letters: string; className?: string }) {
  return (
    <div
      aria-hidden
      className={cn(
        "grid place-items-center rounded-full bg-[radial-gradient(circle_at_35%_30%,#d9be85,#b69658_45%,#7d6334)] font-card font-semibold text-[#3b2d12] shadow-[inset_0_2px_3px_rgba(255,255,255,0.35),inset_0_-3px_6px_rgba(0,0,0,0.25),0_6px_14px_rgba(23,21,19,0.3)]",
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
