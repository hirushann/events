"use client";

// A client component for its ids: on the server useId starts again with every request, so a mark that arrived by a
// later navigation could share its mask's id with one already on the page, and lose its gaps if that one is hidden.
import { useId } from "react";
import { MARK, type MarkTone } from "@/lib/brand";
import { cn } from "@/lib/utils";

const at = ([x, y]: readonly [number, number], angle: number) => `translate(${x} ${y}) rotate(${angle})`;

/**
 * The mark: a lotus whose middle petal is the flame. The gaps between its petals are cut out, so it sits on any
 * background. `tone`: "dark" on pink or plum, "mono" in the text colour (print). `lighting`: the petal lights once,
 * or over and over while something loads. src/app/icon.svg and apple-icon.png are drawn from the same shapes.
 */
export function LogoMark({ className, tone = "light", lighting }: { className?: string; tone?: MarkTone; lighting?: "once" | "loading" }) {
  const id = useId();
  const { outer, inner, middle, gap } = MARK;
  const fill = MARK.tones[tone];
  const cut = { fill: "#000", stroke: "#000", strokeWidth: gap * 2 };
  const middleShape = { d: middle.d, transform: at(middle.at, 0) };
  return (
    <svg viewBox={MARK.viewBox} aria-hidden className={cn("h-8 w-9 shrink-0 overflow-visible", className)}>
      <mask id={`${id}i`} maskUnits="userSpaceOnUse" x="0" y="0" width="100" height="100">
        <path d="M0 0H100V100H0Z" fill="#fff" />
        <path {...middleShape} {...cut} />
      </mask>
      <mask id={`${id}o`} maskUnits="userSpaceOnUse" x="0" y="0" width="100" height="100">
        <path d="M0 0H100V100H0Z" fill="#fff" />
        {inner.angles.map((a) => (
          <path key={a} d={inner.d} transform={at(inner.at, a)} {...cut} />
        ))}
        <path {...middleShape} {...cut} />
      </mask>
      <g mask={`url(#${id}o)`} fill={fill.outer}>
        {outer.angles.map((a) => (
          <path key={a} d={outer.d} transform={at(outer.at, a)} />
        ))}
      </g>
      <g mask={`url(#${id}i)`} fill={fill.inner}>
        {inner.angles.map((a) => (
          <path key={a} d={inner.d} transform={at(inner.at, a)} />
        ))}
      </g>
      <g className={lighting === "loading" ? "petal-lighting" : lighting && "petal-lit"} fill={fill.middle}>
        <path {...middleShape} />
      </g>
    </svg>
  );
}
