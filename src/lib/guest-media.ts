// Photographs and clips for styled guest pages and the ribbon and seal openings. The files are made outside the
// repo (assets-src/guest/README.md says how), converted by `npm run guest-media`, which also writes the list in
// guest-media.json. Anything missing from the list falls back to the drawn version, so the page never depends on it.
import media from "./guest-media.json";

/** A photographed opening: the still shown before the tap, then a clip of it opening, or else a second still to fade
 *  to. The `Wide` ones are the same pictures in landscape, for a screen wider than it is tall. */
export type SceneFilm = { poster: string; posterWide?: string; end?: string; endWide?: string; video?: string };

/** The screens that get the landscape pictures. */
export const WIDE_SCREEN = "(min-aspect-ratio: 1/1)";

type Pictures = Record<string, string | undefined>;
const list = media as { backdrop: Pictures; backdropWide?: Pictures; film: Record<string, SceneFilm | undefined> };
const cover = (url: string | undefined) => (url ? `url("${url}") center / cover no-repeat` : undefined);

/** The photo behind a style's opening screen, as a CSS background, if there is one. */
export const backdropArt = (style: string): string | undefined => cover(list.backdrop[style]);
/** The same in landscape (`--g-art-wide` in themes.css). */
export const backdropArtWide = (style: string): string | undefined => cover(list.backdropWide?.[style]);

export const sceneFilm = (kind: string | null | undefined): SceneFilm | undefined => (kind ? list.film[kind] : undefined);
