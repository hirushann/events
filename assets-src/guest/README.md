# Photographs and clips for guest pages

Drop the files below into this folder, then run `npm run guest-media` (needs ffmpeg). It writes phone-sized copies
to `public/guest` and lists them in `src/lib/guest-media.json`. Anything missing keeps its drawn version, so the
files can arrive one at a time. Commit `public/guest` and the JSON file.

| File here | What it is | Used for |
|---|---|---|
| `velvet.png` | portrait still | behind the names on a Velvet page |
| `lace.png` | portrait still | behind the names on a Lace page |
| `garden.png` | portrait still | behind the names on a Garden page |
| `seal-first.png`, `seal-last.png` | two portrait stills, same framing | "Sealed envelope" opening: closed, then open (they cross-fade) |
| `seal.mp4` | 8-second clip from those two stills | the envelope really opening (replaces the cross-fade) |
| `ribbon-first.png`, `ribbon-last.png` | two portrait stills, same framing | "Ribbon bow" opening: tied, then gone |
| `ribbon.mp4` | 8-second clip from those two stills | the bow really untying |

Any still may also come in landscape (16:9), named with `-wide` (`velvet-wide.jpg`, `seal-first-wide.jpg`): screens wider
than they are tall get that one, phones keep the portrait. `.jpg`, `.jpeg` and `.webp` work too. Clips are sped up to 3 seconds and stripped of sound.

## Making them in Google Flow (labs.google/fx/tools/flow)

Use one project, portrait 9:16, one image per prompt, and the same image model for the whole set. Stills cost no
credits on a free account; each clip costs about 10 (check the price Flow shows before approving).

No picture may contain words, letters, numbers or a logo: the names are put on by the page. Check every result for
stray lettering, extra objects and framing before saving it here.

Look line, added word for word to the end of every prompt:

> Photographed from directly above in soft natural window light, shallow depth of field, real paper, fabric and wax textures, muted palette of deep wine #5a0f20, ivory #fbf6ee and antique gold, editorial wedding stationery photography, no text, no letters, no numbers, no logos, no watermark.

Stills:

1. **velvet** — "Extreme close-up of dark burgundy dahlia and peony petals filling the whole frame, velvety, lit from the upper left, the centre of the frame darker and calm so white text can sit on it."
2. **lace** — "Ivory silk and fine ivory lace laid in soft folds filling the whole frame, low contrast, the centre of the frame calm and evenly lit."
3. **garden** — "Sage green linen filling the frame, with sprigs of olive and eucalyptus leaves only along the left and right edges, the centre empty and calm." (for this one replace the wine in the look line with sage green #5d6e58)
4. **seal-first** — "A closed deep wine envelope lying centred on ivory silk and lace, pointed flap down, sealed with one round antique gold wax seal with a plain blank face, envelope fills two thirds of the frame width, empty space above it."
5. **seal-last** — "Use the image titled '<title of 4>' as the reference and keep the camera, framing, envelope and silk exactly identical. The only change: the flap is lifted open, the wax seal is gone, and a blank ivory card has slid halfway up out of the envelope."
6. **ribbon-first** — "A wide sheer ivory organza ribbon tied in one large soft bow across the middle of a flat deep wine velvet surface that fills the frame, ribbon running off both the left and right edges, long loose tails hanging down, lit from the upper left."
7. **ribbon-last** — "Use the image titled '<title of 6>' as the reference and keep the camera, framing, velvet and light exactly identical. The only change: the ribbon is completely gone, leaving the bare velvet."

Clips (Frames to Video, first and last frame as named; 8 seconds):

- **seal** — first frame 4, last frame 5: "The wax seal lifts away, the flap of the envelope opens upward, and the blank ivory card slides halfway up out of the envelope and stops. Camera locked off, no camera movement, no change of light. One continuous shot, no cuts, no dissolves, no text."
- **ribbon** — first frame 6, last frame 7: "The bow is pulled loose from the knot, unties, and the ribbon slides down and off the bottom of the frame, leaving the bare velvet. Camera locked off, no camera movement, no change of light, no lens flare. One continuous shot, no cuts, no dissolves, no text."

Reject a clip that cuts, flares, cross-fades between two versions of the scene, or shows lettering.
