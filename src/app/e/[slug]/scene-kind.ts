// Shared by server pages (to pick the hint text) and the client entrance: keep it free of "use client".
export const SCENE_KINDS = ["lamp", "betel", "airmail", "ribbon", "seal"] as const;
export type SceneKind = (typeof SCENE_KINDS)[number];

/** The illustrated entrances, which have a hint of their own ("Touch each wick…"); the others say "Tap to open". */
export const sceneKind = (entrance?: string): SceneKind | null => (SCENE_KINDS as readonly string[]).includes(entrance ?? "") ? (entrance as SceneKind) : null;

/** The ribbon and the sealed envelope are drawn in three colours: a styled page passes its own, others get these. */
export type SceneTone = { ground: string; lit: string; paper: string };
export const DEFAULT_TONE: SceneTone = { ground: "#5a0f20", lit: "#861a33", paper: "#fbf6ee" };
