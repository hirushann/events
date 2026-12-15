"use client";

import { Popover } from "@base-ui/react/popover";
import { useRef, useState, type KeyboardEvent, type PointerEvent, type ReactElement } from "react";
import { cn } from "@/lib/utils";

type Hsv = { h: number; s: number; v: number };
const clamp = (n: number) => Math.min(1, Math.max(0, n));

export function hexToHsv(hex: string): Hsv {
  const n = parseInt(hex.slice(1), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) => c / 255);
  const max = Math.max(r, g, b);
  const d = max - Math.min(r, g, b);
  let h = 0;
  if (d) h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return { h: (h * 60 + 360) % 360, s: max ? d / max : 0, v: max };
}

export function hsvToHex({ h, s, v }: Hsv): string {
  const f = (n: number) => {
    const k = (n + h / 60) % 6;
    return Math.round((v - v * s * Math.max(0, Math.min(k, 4 - k, 1))) * 255);
  };
  return `#${[f(5), f(3), f(1)].map((c) => c.toString(16).padStart(2, "0")).join("")}`.toUpperCase();
}

const HEX = /^#[0-9A-F]{6}$/;

/**
 * The app's colour picker, in place of the browser's: a shade square, a hue slider and a hex box in a popover.
 * `value` is "#RRGGBB". `children` is the button that opens it (a swatch by default).
 */
export function ColorField({ value, onChange, label, labels, className, children }: { value: string; onChange: (hex: string) => void; label: string; labels: { shade: string; hue: string; hex: string }; className?: string; children?: ReactElement }) {
  const hex = HEX.test(value.toUpperCase()) ? value.toUpperCase() : "#B69658";
  // Hue and saturation are kept here too: grey and black have none, and the handles must not jump when they pass through.
  const [hsv, setHsv] = useState(() => hexToHsv(hex));
  const [seen, setSeen] = useState(hex);
  const [typed, setTyped] = useState(hex);
  if (seen !== hex) {
    setSeen(hex);
    setTyped(hex);
    if (hsvToHex(hsv) !== hex) setHsv(hexToHsv(hex));
  }
  const pick = (next: Hsv) => {
    setHsv(next);
    const out = hsvToHex(next);
    setSeen(out);
    setTyped(out);
    if (out !== hex) onChange(out);
  };

  const square = useRef<HTMLDivElement>(null);
  const drag = (e: PointerEvent) => {
    const box = square.current!.getBoundingClientRect();
    pick({ h: hsv.h, s: clamp((e.clientX - box.left) / box.width), v: clamp(1 - (e.clientY - box.top) / box.height) });
  };
  const nudge = (e: KeyboardEvent) => {
    const step = e.shiftKey ? 0.1 : 0.02;
    const by: Record<string, [number, number]> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, step], ArrowDown: [0, -step] };
    const move = by[e.key];
    if (!move) return;
    e.preventDefault();
    pick({ h: hsv.h, s: clamp(hsv.s + move[0]), v: clamp(hsv.v + move[1]) });
  };

  return (
    <Popover.Root>
      <Popover.Trigger
        aria-label={`${label}: ${hex}`}
        render={children}
        className={children ? undefined : cn("h-9 w-full cursor-pointer rounded-md border outline-none focus-visible:ring-3 focus-visible:ring-ring/50", className)}
        style={children ? undefined : { background: hex }}
      />
      <Popover.Portal>
        <Popover.Positioner sideOffset={6} className="z-[90]">
          <Popover.Popup aria-label={label} className="grid w-60 gap-3 rounded-2xl border bg-card p-3 shadow-float outline-none">
            <div
              ref={square}
              role="slider"
              tabIndex={0}
              aria-label={labels.shade}
              aria-valuetext={hex}
              aria-valuenow={Math.round(hsv.v * 100)}
              onKeyDown={nudge}
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                drag(e);
              }}
              onPointerMove={(e) => e.buttons === 1 && drag(e)}
              className="relative h-36 cursor-crosshair touch-none rounded-lg outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
              style={{ background: `linear-gradient(to top, #000, transparent), linear-gradient(to right, #fff, transparent), hsl(${hsv.h} 100% 50%)` }}
            >
              <span aria-hidden className="pointer-events-none absolute size-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-[0_0_0_1px_rgb(0_0_0/0.4)]" style={{ left: `${hsv.s * 100}%`, top: `${(1 - hsv.v) * 100}%`, background: hex }} />
            </div>
            <input type="range" min={0} max={359} value={Math.round(hsv.h)} aria-label={labels.hue} onChange={(e) => pick({ ...hsv, h: +e.target.value })} className="hue-slider" />
            <div className="flex items-center gap-2">
              <span aria-hidden className="size-9 shrink-0 rounded-lg border" style={{ background: hex }} />
              <input
                aria-label={labels.hex}
                value={typed}
                spellCheck={false}
                maxLength={7}
                onChange={(e) => {
                  const next = e.target.value.trim().toUpperCase().replace(/^([0-9A-F])/, "#$1");
                  setTyped(next);
                  if (HEX.test(next)) {
                    setHsv(hexToHsv(next));
                    setSeen(next);
                    if (next !== hex) onChange(next);
                  }
                }}
                onBlur={() => setTyped(hex)}
                className="h-9 w-full min-w-0 rounded-lg border border-input bg-transparent px-2.5 font-mono text-base uppercase outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
              />
            </div>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}
