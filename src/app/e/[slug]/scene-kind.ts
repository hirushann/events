// Shared by server pages (to pick the hint text) and the client entrance: keep it free of "use client".
export type SceneKind = "lamp" | "betel" | "airmail";

/** The illustrated entrances, which have a hint of their own ("Touch each wick…"); the others say "Tap to open". */
export const sceneKind = (entrance?: string): SceneKind | null => (entrance === "lamp" || entrance === "betel" || entrance === "airmail" ? entrance : null);
