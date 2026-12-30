import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import media from "./guest-media.json";
import { backdropArt, sceneFilm } from "./guest-media";

describe("guest page photographs", () => {
  it("lists only files that are in public/guest, so a page never asks for a missing picture", () => {
    const list = media as { backdrop: Record<string, string>; backdropWide?: Record<string, string>; film: Record<string, Record<string, string>> };
    const urls = [...Object.values(list.backdrop), ...Object.values(list.backdropWide ?? {}), ...Object.values(list.film).flatMap((film) => Object.values(film))];
    for (const url of urls) {
      expect(url).toMatch(/^\/guest\/[a-z-]+\.(jpg|mp4)\?v=[a-z0-9]+$/);
      expect(existsSync(`public${url.split("?")[0]}`), url).toBe(true);
    }
    for (const film of Object.values(list.film)) expect(film.poster).toBeTruthy();
    // A landscape picture only ever stands in for a portrait one.
    for (const style of Object.keys(list.backdropWide ?? {})) expect(list.backdrop[style]).toBeTruthy();
  });

  it("gives nothing for a style or scene without pictures, so the drawn version is used", () => {
    expect(backdropArt("classic")).toBeUndefined();
    expect(sceneFilm(null)).toBeUndefined();
    expect(sceneFilm("lamp")).toBeUndefined();
  });
});
