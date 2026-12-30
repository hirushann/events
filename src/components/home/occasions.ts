// The occasions the home page shows (text in marketing.occasions.items.* and marketing.samples.*), with the event
// type each one starts in the app. Palettes are the swatches under each occasion in the switcher.
export const OCCASIONS = [
  { key: "wedding", type: "WEDDING", palette: ["#f4ead7", "#b69658", "#9e472a"] },
  { key: "homecoming", type: "HOMECOMING", palette: ["#e9d6dc", "#d6e3d3", "#f2e2c4"] },
  { key: "birthday", type: "BIRTHDAY", palette: ["#f6c9a8", "#f2e394", "#9fd3c7"] },
  { key: "almsgiving", type: "ALMSGIVING", palette: ["#faf8f5", "#ece3cf", "#d9822b"] },
  { key: "corporate", type: "CORPORATE", palette: ["#14161c", "#2b3a67", "#c7a35a"] },
] as const;

export type OccasionKey = (typeof OCCASIONS)[number]["key"];

/** The sample invitations (try-it demo, designs): every occasion but the homecoming, which belongs to a wedding. */
export const SAMPLE_KEYS = ["wedding", "birthday", "almsgiving", "corporate"] as const;
export type SampleKey = (typeof SAMPLE_KEYS)[number];
/** Each sample's date and time for the try-it demo's picker. */
export const SAMPLE_WHEN: Record<SampleKey, string> = {
  wedding: "2027-03-12T09:41",
  birthday: "2027-04-03T16:00",
  almsgiving: "2027-04-17T18:30",
  corporate: "2027-05-07T19:00",
};
