import type { CSSProperties } from "react";
import { Plus_Jakarta_Sans } from "next/font/google";
import localFont from "next/font/local";

// The brand pair, Yaldevi for headings and Jakarta for the rest, shared by every root layout and the global 404.
// Next preloads what the global 404 imports on every page, guest pages included, so keep this file to these two.

// Google's Yaldevi always comes with its Sinhala part, which any Sinhala name in a heading would fetch; this is the Latin part alone.
// The name must differ from `yaldevi` by more than capitals: font names ignore case, so the two would merge.
const headingLatin = localFont({
  variable: "--font-yaldevi",
  src: "./e/fonts/yaldevi-latin.woff2",
  weight: "200 700",
  declarations: [{ prop: "unicode-range", value: "U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD" }],
});
const jakarta = Plus_Jakarta_Sans({ variable: "--font-jakarta", subsets: ["latin"], weight: ["400", "500", "600", "700"] });

export const brandFontVariables = `${headingLatin.variable} ${jakarta.variable}`;

/**
 * For pages without the app's other fonts. Every variable the theme's font stacks name must exist: one missing var()
 * voids the whole font-family and the page falls back to Times.
 */
export const systemFontStyle = {
  "--font-yaldevi-si": "system-ui",
  "--font-sinhala": "system-ui",
  "--font-tamil": "system-ui",
  "--font-geist-sans": "system-ui",
  "--font-geist-mono": "ui-monospace",
} as CSSProperties;
