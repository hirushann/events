# Lotus & Lamp rebrand: The Lit Petal

Status: approved and built on 24 December 2026.

## Why

The owner dislikes the current look (deep green, brass, ivory, thin serif letters) and wants a brand people
recognise. The current look is the usual "luxury wedding stationery" look: it could belong to anyone, and it says
"wedding" when the product is for every occasion. The name stays Lotus & Lamp.

The owner was shown three directions (A Lit Petal, B Night Lamp, C Temple Lotus) and picked **A**.

**The idea:** a lotus whose middle petal is the flame. The lotus and the lamp in one shape. Everything else follows
from it: one petal is lit, the rest are pink.

## Goals

1. Someone who has seen the logo once knows it again, at app-icon size and in one colour.
2. The website, sign-in, dashboard, emails, receipts and link previews all look like one brand.
3. It suits a birthday, an almsgiving and a company evening as well as a wedding.
4. Everything stays easy to read, in English, Sinhala and Tamil, on cheap phones in sunlight.

## Not part of this

- Invitation cards: templates, their colours, fonts and opening scenes. Hosts' existing designs must not change by a pixel.
- Prices, legal pages, the "Placeholder" stories and prices, the domain, putting the site live.
- Social media pictures and printed material. A dark theme (there is no switch for one today).
- New features or changes to how any screen works.

## What would make it a failure

- Pink fighting with a couple's own card on the page their guests see.
- Pink buttons and red error messages being mistaken for each other.
- Half-changed screens: any leftover green, brass or thin serif lettering outside an invitation card.

## Approaches

| | What | Trade-off |
|---|---|---|
| 1 | Change only the colour and font values | Quickest. But brass is used for thin lines, small labels and buttons alike, and flame orange can't do all three (it is unreadable as text on light). The homepage would still have the old layout and mood. |
| **2** | **New named colours, each old use sorted by its job; homepage hero and closing section rebuilt; everything else recoloured** | **More work, but no leftovers and names in the code that mean what they say.** |
| 3 | Website first, dashboard and guest pages later | People would sign up on a pink site and land in a green one. |

Going with **2** (my call: the owner chose the look and left the how to me).

## The brand

### Logo

- Mark: five petals. Middle petal Flame, the two beside it pink, the two outer ones lighter pink, with a thin gap in
  the background colour between them. The shapes are `petal()` and `markA()` in the appendix.
- Three versions: on light, on pink or plum, and one colour (for receipts and print).
- Name: "Lotus & Lamp" in Yaldevi Bold. The "&" is Nelum pink on light, Flame on pink or plum. No italic.
- App icon and browser icon: the on-pink mark on a Nelum pink square. The browser icon draws only the three
  inner petals, slightly larger: checked at 16 and 24px, where five petals blur together.
- Used without the square everywhere except icons.

### Colours

| Name | Value | Job |
|---|---|---|
| Nelum pink `nelum` | `#C81E5B` | Main buttons, links, large panels, big numbers |
| Deep nelum `nelum-deep` | `#A3154A` | Pressed and hovered main buttons |
| Petal `petal` | `#FFD3DC` | Soft fills, chosen items, the lighter panel |
| Flame `flame` | `#FF9F1C` | The one lit thing: main button on pink or plum, the lit petal, small highlights |
| Deep flame `flame-deep` | `#8F4A00` | Orange when it has to be small text on light |
| Night plum `plum` | `#3B0F2B` | Text, dark panels |
| Soft plum `plum-soft` | `#6E4A60` | Secondary text |
| Rice paper `rice` | `#fdf8f6` | Page background |
| Guest page `guest` | `#FAF8F8` | Background of guest pages: near-white, no pink in it |
| Line `line` | `#efe5e2` | Hairlines and card borders |
| Field line `field` | `#A07C8F` | Borders of inputs (darkened while building: `#A98598` measured under 3:1 on Rice) |
| White | `#FFFFFF` | Cards |
| Success / Warning / Error | `#1F6B4F` / `#8A5200` / `#A32A12` | Status only |

Measured contrast (4.5 is the minimum for normal text, 3 for text of 24px and up):

| Pair | Ratio | Rule |
|---|---|---|
| White on Nelum pink | 5.5 | any size |
| Rice on Nelum pink | 5.1 | any size |
| Nelum pink on Rice / white | 5.1 / 5.5 | any size |
| Plum on Flame | 7.9 | any size |
| Plum on Rice / Petal | 15.1 / 12.1 | any size |
| Soft plum on Rice / Petal | 6.9 / 5.6 | any size |
| Nelum pink on Petal, Petal on Nelum pink | 4.1 | 24px and up only |
| Flame on Nelum pink | 2.7 | logo and decoration only |
| **White on Flame** | **2.1** | **never** |
| **Flame on Rice** | **1.9** | **never as text or as the only edge of a control** |
| Error on Rice | 6.7 | any size |

Colour rules:

- One Flame button per view, and only on pink or plum. On light pages the main button is pink.
- Pink never means "wrong". Errors use Error brick **and** an icon or words; destructive buttons are a tinted brick,
  never a solid fill, so they can't be taken for the main button.
- Status is never shown by colour alone. "Waiting" states (awaiting reply, not sent, draft) are a neutral grey-plum tint, not pink.

### Lettering

- Headings, the name and big numbers: **Yaldevi** 600 and 700 (has Latin and Sinhala, so English and Sinhala headings
  match). Tamil headings: Noto Sans Tamil 600.
- Everything else: Plus Jakarta Sans, as now. Sinhala and Tamil body text: Noto Sans, as now.
- Cormorant leaves the interface but stays wherever it is part of an invitation, under its own name `font-card`: the
  sample cards on the homepage, and the opening scenes on guest pages, which write the guest's name and the event title in it
  (`envelope.tsx`, `scenes.tsx`, including the plain envelope that uses `font-heading` today). Upright only; the italic goes.
- The existing size scale stays. Headings lose the wide-spaced capital labels above them and the italics.

### Shape, pattern, movement

- Rounder: buttons 18px corners, cards about 20px, inputs 14px.
- Shadows are tinted plum instead of brown, and used less. The paper-grain overlay goes.
- Pattern: rows of petals with a few lit (as on the board). On the closing section, the sign-in panel and the link preview
  picture; never behind text to be read.
- One signature movement: the middle petal lights (grows from its base and warms from pink to orange, about 0.7s). In the
  homepage hero once, and on loading screens. People who ask for less motion see it already lit.

### Voice

Warm, plain and short. Line: **"Every occasion, beautifully lit."** "Atelier", "suites" and similar stationery
words become everyday ones ("Designs", "How it works"). The main button stays "Begin your invitation". New wording goes into
English, Sinhala and Tamil; the Sinhala and Tamil need a native speaker's check before launch.

## Where it goes

**Homepage.** Same sections in the same order. Hero: flat Nelum pink, the line above as the headline, three real template
cards of different occasions fanned out on the right (they replace the turning sample card, which looks like old stationery), and the large mark growing out of the bottom corner. The animated pond goes (from the hero and
the closing section): it carries the old mood, sits behind the text, and is the heaviest thing on the page. The closing
section becomes pink with the pattern. Occasions section: plum panel. Popular plan: pink panel. All other sections:
Rice or white, recoloured. The sample cards and the swatches that show card palettes keep their own colours; in the
company-evening swatches the old brand green and brass are replaced (it was showing our colours, not a card's).

**Sign-in, register, reset password.** Same forms on Rice. On wide screens, a pink pattern panel with the mark beside
the form.

**Dashboard.** White cards on Rice, pink main buttons, Petal for the chosen menu item, Yaldevi titles and
numbers. Charts and progress bars: pink, Flame, plum, light pink `#F58AAB`, green, always with labels.

**Guest pages.** The host's card is the star, so the brand steps back: near-white background, white cards, **plum**
buttons and headings, Line hairlines. Plum sits quietly beside any card colour, and some events are solemn: bright pink is
wrong under a memorial almsgiving card. Pink and orange appear only in the small
"Made with Lotus & Lamp" mark at the bottom, on loading, closed and error pages, and, in pale
petal tones, the burst of petals after a reply.
This differs from the phone in the board, which showed a pink guest page. Opening scenes (envelope, doors, lamp
and so on) keep their colours. Phones keep using their own Sinhala and Tamil fonts, so pages stay light; the
Latin display-font download goes from about 75 KB to about 60 KB (Yaldevi 21 KB, plus upright Cormorant for the scenes).

**Emails.** To hosts: the name in bold plum at the top (text, not a picture, since many mail apps block pictures) and a
pink button. To guests: no brand at the top, plum button.

**Receipts, seating print-outs.** One-colour plum mark, plum text on white.

**Link preview for the website, browser icon, phone home-screen icon, address-bar colour.** New.

**Error and not-found pages.** Follow the area they are in.

## Constraints

- Starting point: the finished but uncommitted work on `initial-build` touches many of the same files. It should be
  committed on its own first, so the rebrand can be reviewed and undone separately. This needs the owner's yes.
- Follow CLAUDE.md: all text through the language files (three languages), sizes from the scale, app controls, CHANGELOG entry.
- Guest pages stay static and small. The homepage must load no more than it does now (it should load less without the pond).
- `three` stays installed: the gateway opening scene uses it.
- Old colour names (`alabaster`, `paper`, `ink`, `stone`, `ceylon`, `brass`, `brass-deep`, `cinnamon`) are removed, not kept as aliases, so a
  missed spot fails a check instead of quietly looking odd.
- The Lotus & Lamp, visual system and guest page notes in CLAUDE.md are updated to match.

## How we know it is done

- An automated check reads the colour values and fails if a pair in the table above drops below its minimum.
- An automated check fails if an old colour name or old brand value remains outside invitation card code. Counted as card
  code: `src/lib/design`, `prisma/templates.ts`, the opening scenes, `invite-card.tsx`, and the palette swatches in `occasions.ts`
  and `anatomy.tsx`.
- Before-and-after pictures of existing card designs **and of every opening scene** are identical.
- Every main screen is looked at on phone and desktop width, and in Sinhala and Tamil where it has them; the mark is looked at at
  16, 32 and 180px.
- Type check, lint, unit tests and browser tests pass, and the finished build runs.
- Left for the owner: a look on a real iPhone, and a native speaker for the new Sinhala and Tamil.

## Left to the builder

File layout, how colour names map to component classes, exact spacing, the order of work (shared pieces first, so no
screen is styled twice), and how the lighting movement is drawn.

## Worth knowing

Nobody has checked whether the name or a similar lotus mark is already registered in Sri Lanka. Worth a search
before spending on print or advertising. It doesn't block this work.

## Appendix: mark geometry

On a 100 × 100 grid. `petal(cx, cy, angle, h, w)` is this path, moved to `cx cy` and rotated by `angle` about that point:
`M0 0 C w -0.28h, 0.92w -0.66h, 0 -h C -0.92w -0.66h, -w -0.28h, 0 0 Z`

Drawn in this order:

| Petals | cx, cy | Angle | h | w | On light | On pink | Gap line |
|---|---|---|---|---|---|---|---|
| Outer two | 50, 84 | ±68° | 50 | 15 | `#F8A3BB` | `#F58AAB` | none |
| Inner two | 50, 84 | ±37° | 62 | 19 | `#F0648F` | `#FFD3DC` | 2.6, background colour |
| Middle | 50, 86 | 0° | 76 | 22 | `#FF9F1C` | `#FFB53F` | 2.6, background colour |

One colour: all petals the same, gap lines kept.
