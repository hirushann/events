import { Cormorant_Garamond, Pinyon_Script } from "next/font/google";
import { brandFontVariables } from "../brand-fonts";

// Guest pages: Latin webfonts only. Sinhala and Tamil use the phone's own fonts (every Android, iOS and Windows device
// ships them) instead of a ~100 KB download each; see `systemFontStyle`.
// The opening scenes write the guest's name and the event's title in it.
const cormorant = Cormorant_Garamond({ variable: "--font-cormorant", subsets: ["latin"], weight: ["400", "500", "600"] });
// Cards name "Cormorant Garamond" themselves, and this is where their italic lines come from. Fetched only by those cards.
const cormorantItalic = Cormorant_Garamond({ variable: "--font-cormorant-italic", subsets: ["latin"], weight: ["400", "500", "600"], style: ["italic"], preload: false });

// The script headings of the "lace" page style (themes.css). Declared for every guest page, fetched only by pages that use it.
const script = Pinyon_Script({ variable: "--font-script", subsets: ["latin"], weight: "400", preload: false });

export const guestFontVariables = `${brandFontVariables} ${cormorant.variable} ${cormorantItalic.variable} ${script.variable}`;
