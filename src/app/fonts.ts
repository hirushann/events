import { Cormorant_Garamond, Geist, Geist_Mono, Noto_Sans_Sinhala, Noto_Sans_Tamil, Plus_Jakarta_Sans } from "next/font/google";

export const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
export const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });
// Not preloaded: browsers fetch these only when Sinhala/Tamil glyphs are on the page.
// Two static weights instead of the full variable font: far smaller downloads on guest pages.
export const notoSinhala = Noto_Sans_Sinhala({ variable: "--font-sinhala", subsets: ["sinhala"], weight: ["400", "600"], preload: false });
export const notoTamil = Noto_Sans_Tamil({ variable: "--font-tamil", subsets: ["tamil"], weight: ["400", "600"], preload: false });

// Guest pages: Latin webfont only. Sinhala/Tamil use the phone's own fonts (every Android, iOS and Windows
// device ships one) instead of a ~130 KB download — see the --font-sinhala/--font-tamil overrides in src/app/e/layout.tsx.
// The brand pair: an editorial display serif (titles) over a humanist sans (everything else).
export const cormorant = Cormorant_Garamond({ variable: "--font-cormorant", subsets: ["latin"], weight: ["400", "500", "600"], style: ["normal", "italic"] });
export const jakarta = Plus_Jakarta_Sans({ variable: "--font-jakarta", subsets: ["latin"], weight: ["400", "500", "600", "700"] });

// Guest pages wear the brand pair too (the card brings its own fonts as images or inline CSS).
export const guestFontVariables = `${cormorant.variable} ${jakarta.variable}`;

export const fontVariables = `${geistSans.variable} ${geistMono.variable} ${notoSinhala.variable} ${notoTamil.variable} ${cormorant.variable} ${jakarta.variable}`;
