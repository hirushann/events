import { Cormorant_Garamond, Geist, Geist_Mono, Noto_Sans_Sinhala, Noto_Sans_Tamil, Yaldevi } from "next/font/google";
import { brandFontVariables } from "./brand-fonts";

// Fonts for the website and the host app. Guest pages have their own, lighter set in src/app/e/fonts.ts.

export const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
export const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });
// Not preloaded: browsers fetch these only when Sinhala/Tamil glyphs are on the page.
export const notoSinhala = Noto_Sans_Sinhala({ variable: "--font-sinhala", subsets: ["sinhala"], weight: ["400", "600"], preload: false });
export const notoTamil = Noto_Sans_Tamil({ variable: "--font-tamil", subsets: ["tamil"], weight: ["400", "600"], preload: false });

// The headings' Sinhala letters, from the same family as the brand's Latin ones (brand-fonts.ts).
export const yaldevi = Yaldevi({ variable: "--font-yaldevi-si", subsets: ["sinhala"], preload: false });
// Not a brand font: the lettering of the sample cards and the opening scenes (`font-card`). Fetched only where they show.
// Cards name "Cormorant Garamond" themselves, and their italic lines come from here.
export const cormorant = Cormorant_Garamond({ variable: "--font-cormorant", subsets: ["latin"], weight: ["400", "500", "600"], style: ["normal", "italic"], preload: false });

export const fontVariables = `${brandFontVariables} ${geistSans.variable} ${geistMono.variable} ${notoSinhala.variable} ${notoTamil.variable} ${cormorant.variable} ${yaldevi.variable}`;
