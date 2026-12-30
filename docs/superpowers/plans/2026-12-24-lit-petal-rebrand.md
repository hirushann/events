# Lit Petal Rebrand Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Replace the green/brass/serif look with the approved Lit Petal brand everywhere except inside invitation cards.

**Architecture:** Brand facts (colours, mark geometry) live in `src/lib/brand.ts`; `globals.css` holds the same colours as tokens and a test keeps the two in step. Components only use token classes. Guest pages reuse the same tokens but remap the main colour to plum through `[data-guest]`.

**Tech Stack:** Next.js 16, Tailwind 4 tokens, next/font, motion/react, Vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-24-lit-petal-rebrand-design.md`

## Global Constraints

- Invitation cards, templates and opening scenes render exactly as before.
- No new text sizes; all text through the three language files; app controls only.
- `/e/[slug]` stays static; its Latin display-font download is no larger than before (75 KB).
- No commits (owner has not said yes). Backup of the starting point: scratchpad `before-rebrand/`.

## Review Focus

- A Sinhala guest page must not start downloading Yaldevi's 99 KB Sinhala file → `[lang=si]` falls back to the phone's font; checked by network log.
- Two logos on a page, one hidden (sidebar on a phone): the visible mark must keep its gaps → each mark's masks have their own ids.
- Visitors who ask for less motion see the petal already lit.
- "Awaiting reply" must not look like an error → `--muted` is a grey-plum, tested for hue distance from `--destructive`.
- A long Tamil headline must not lose its descenders in the masked lines on the homepage → looked at in ta.

## Tasks

1. **Brand core.** Create `src/lib/brand.ts` (`BRAND` colours, `petalPath(h, w)`, `MARK` petals), `src/lib/brand.test.ts` (contrast pairs from the spec, tokens equal `BRAND`, no old names or values outside card code, icon.svg uses the mark). Modify `globals.css`, `fonts.ts` (`yaldevi`, upright `cormorant`, lazy `cormorantCards`), `logo.tsx` (`LogoMark({ className, tone?: "light" | "dark" | "mono", lighting?: boolean })`), `icon.svg`, `apple-icon.png`, `opengraph-image.png`, `public/brand/petals.svg`.
2. **Homepage.** Hero rebuilt with three pictures of real templates (`public/home/card-*.webp`), closing section with pattern, pond files deleted, `Eyebrow` and `Grain` removed, plain wording in en/si/ta.
3. **Host side.** Token names swapped by role; `AuthShell` (pattern panel beside the forms) for sign-in, register, forgot and reset; neutral waiting states; chart colours; receipts one-colour mark; `simpleHtml(lang, paragraphs, button?, audience?: "host" | "guest")`.
4. **Guest pages.** `[data-guest]` tokens, plum buttons, near-white ground, scenes and plain envelope on `font-card`, pale petal burst, theme colour.
5. **Proof.** Type check, lint, unit, build, browser tests (desktop and phone); before/after comparison of all cards and scenes; every main screen looked at on both widths and in Sinhala and Tamil; CLAUDE.md and CHANGELOG updated; `graphify update .`.
