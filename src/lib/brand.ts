// The Lit Petal brand: a lotus whose middle petal is the flame. The one place for its colours and the mark's shapes.
// The app reads the colours as the tokens of the same names in src/app/globals.css (brand.test.ts keeps the two in
// step); this file is for what can't read CSS: emails, the icons, the address bar.
export const BRAND = {
  nelum: "#c81e5b", // main buttons, links, large panels, big numbers
  "nelum-deep": "#a3154a", // the main button, hovered
  petal: "#ffd3dc", // soft fills, chosen items
  flame: "#ff9f1c", // the one lit thing: never white text on it, never as text on a light background
  "flame-deep": "#8f4a00", // orange as small text on a light background
  plum: "#3b0f2b", // text, dark panels
  "plum-soft": "#6e4a60", // secondary text
  rice: "#fdf8f6", // page background
  guest: "#faf8f8", // guest pages' background: no pink in it, it sits beside any card
  line: "#efe5e2", // hairlines and card borders
  field: "#a07c8f", // input borders
  success: "#1f6b4f",
  warning: "#8a5200",
  destructive: "#a32a12",
} as const;

/** One petal, its base at 0,0 and its tip straight up: `h` tall, `w` the reach of its curve to each side. */
export const petalPath = (h: number, w: number) => {
  const n = (x: number) => +x.toFixed(2);
  return `M0 0C${w} ${n(-h * 0.28)} ${n(w * 0.92)} ${n(-h * 0.66)} 0 ${-h}C${n(-w * 0.92)} ${n(-h * 0.66)} ${-w} ${n(-h * 0.28)} 0 0Z`;
};

/** The mark on a 100 × 100 grid, back to front: two outer petals, two inner ones, and the lit one in the middle. */
export const MARK = {
  viewBox: "4 6 92 84",
  gap: 2.6,
  outer: { at: [50, 84], angles: [-68, 68], d: petalPath(50, 15) },
  inner: { at: [50, 84], angles: [-37, 37], d: petalPath(62, 19) },
  middle: { at: [50, 86], angles: [0], d: petalPath(76, 22) },
  tones: {
    light: { outer: "#f8a3bb", inner: "#f0648f", middle: BRAND.flame },
    dark: { outer: "#f58aab", inner: BRAND.petal, middle: "#ffb53f" }, // on pink or plum
    mono: { outer: "currentColor", inner: "currentColor", middle: "currentColor" },
  },
} as const;
export type MarkTone = keyof typeof MARK.tones;
