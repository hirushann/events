// Converts the pictures and clips in assets-src/guest into what guest pages load (public/guest) and lists them in
// src/lib/guest-media.json. Needs ffmpeg. Run: npm run guest-media
//   velvet|lace|garden.(png|jpg|jpeg|webp)      the photo behind that style's opening screen
//   <any still>-wide                            the same picture in landscape, for screens wider than tall (optional)
//   seal-first, seal-last, ribbon-first, ribbon-last   the opening before the tap and after it
//   seal.mp4, ribbon.mp4                        a clip of it opening (optional; without one the two stills cross-fade)
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const SRC = "assets-src/guest", OUT = "public/guest", CLIP_SECONDS = 3;
const STYLES = ["velvet", "lace", "garden"], SCENES = ["seal", "ribbon"];
const ff = (...args) => execFileSync("ffmpeg", ["-v", "error", "-y", ...args], { stdio: ["ignore", "inherit", "inherit"] });
const files = existsSync(SRC) ? readdirSync(SRC) : [];
const find = (name, exts) => files.find((f) => exts.some((ext) => f.toLowerCase() === `${name}.${ext}`));
const IMAGE = ["png", "jpg", "jpeg", "webp"];
// The file's time goes in the address, so a replaced picture is not served from a browser's cache.
const url = (file) => `/guest/${file}?v=${Math.round(statSync(join(OUT, file)).mtimeMs / 1000).toString(36)}`;
const still = (from, name, width = 1080) => {
  ff("-i", from, "-vf", `scale='min(${width},iw)':-2`, "-frames:v", "1", "-q:v", "4", join(OUT, `${name}.jpg`));
  return url(`${name}.jpg`);
};
/** The landscape version of a still, if one was made: shown on screens wider than they are tall. */
const wide = (name) => {
  const file = find(`${name}-wide`, IMAGE);
  return file ? still(join(SRC, file), `${name}-wide`, 1920) : undefined;
};

mkdirSync(OUT, { recursive: true });
const media = { backdrop: {}, backdropWide: {}, film: {} };
for (const style of STYLES) {
  const file = find(style, IMAGE);
  if (!file) continue;
  media.backdrop[style] = still(join(SRC, file), style);
  const landscape = wide(style);
  if (landscape) media.backdropWide[style] = landscape;
}
for (const scene of SCENES) {
  const first = find(`${scene}-first`, IMAGE), last = find(`${scene}-last`, IMAGE), clip = find(scene, ["mp4", "mov", "webm"]);
  if (!first && !clip) continue;
  const film = {};
  if (clip) {
    const from = join(SRC, clip);
    const seconds = Number(execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", from]).toString());
    // Sped up to a fixed length (the opening waits that long before showing the page), no sound, small enough for a phone.
    ff("-i", from, "-an", "-vf", `setpts=PTS*${(CLIP_SECONDS / seconds).toFixed(4)},scale=720:-2,fps=30`, "-c:v", "libx264", "-preset", "slow", "-crf", "27", "-pix_fmt", "yuv420p", "-movflags", "+faststart", join(OUT, `${scene}.mp4`));
    film.video = url(`${scene}.mp4`);
    // The clip's own first frame is the still, so nothing jumps when it starts.
    film.poster = still(join(OUT, `${scene}.mp4`), `${scene}-first`);
  } else {
    film.poster = still(join(SRC, first), `${scene}-first`);
    const posterWide = wide(`${scene}-first`);
    if (posterWide) film.posterWide = posterWide;
    if (last) {
      film.end = still(join(SRC, last), `${scene}-last`);
      const endWide = wide(`${scene}-last`);
      if (endWide) film.endWide = endWide;
    }
  }
  media.film[scene] = film;
}
writeFileSync("src/lib/guest-media.json", JSON.stringify(media, null, 2) + "\n");
console.log(JSON.stringify(media, null, 2));
