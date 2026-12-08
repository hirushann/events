// Sample ceremonies for the home page (text in marketing.ceremonies.*). Coordinates are the venues' real ones.
export const CEREMONIES = [
  { key: "poruwa", coords: "6.8389° N, 79.8636° E", palette: ["#f4ead7", "#b69658", "#9e472a"] },
  { key: "reception", coords: "6.0408° N, 80.2091° E", palette: ["#171513", "#143d32", "#6b2737"] },
  { key: "homecoming", coords: "7.2906° N, 80.6337° E", palette: ["#e9d6dc", "#d6e3d3", "#f2e2c4"] },
] as const;

export type CeremonyKey = (typeof CEREMONIES)[number]["key"];
