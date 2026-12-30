@AGENTS.md

> **Current phase: Phase 1 — MVP (in progress).** Done: event management; template-based invitation design; guest page and sharing; guest list; RSVP; RSVP dashboard and email reminders. Pulled forward from Phase 2 by request: full canvas editor (Konva); WhatsApp API with SMS fallback and message credits (manual top-ups); reception seating (tables per function); plans and card payments through payments.lk (pay to publish). co-host invite links (event Settings → People, `src/server/cohost.ts`; signed with `Event.inviteVersion`, which removing a member bumps to cancel old links). The rest of Phase 2 (check-in, AI wording) stays parked. Update this line when the phase changes.

# Lotus & Lamp

The product is called Lotus & Lamp: the lotus and the oil lamp lit to open every Sri Lankan occasion. The name lives in `app.name` in `src/i18n/messages/{en,si,ta}.json` and stays in English in all three. The brand is **the Lit Petal** (spec: `docs/superpowers/specs/2026-12-24-lit-petal-rebrand-design.md`): a five-petal lotus whose centre petal is the flame (`src/components/logo.tsx`, `logo-mark.tsx`, `src/app/icon.svg`, `src/app/apple-icon.png`, OG image `src/app/(marketing)/opengraph-image.png`, pattern `public/brand/petals.svg`). Its colours and the petal's shape have one source, `src/lib/brand.ts`: nelum pink `#c81e5b`, flame `#ff9f1c`, plum `#3b0f2b`, petal and rice; `brand.test.ts` holds the CSS tokens to it, checks contrast and keeps the old green, brass and ivory names out. Yaldevi (Latin and Sinhala) is for the landing page's headings, the name and every page title (h1); in the host app everything under the h1 (section headings, card and dialog titles, numbers) is Plus Jakarta Sans, semibold.

## Product
Lotus & Lamp is a platform where hosts register, design digital invitation cards for weddings, engagements, homecomings, birthdays, almsgivings and corporate events, share one link, collect RSVPs, and manage the event (guest list, seating, check-in, checklist, budget).

- **Primary market:** Sri Lanka and its diaspora.
- **Differentiators:** WhatsApp-first sharing and reminders; Sinhala/Tamil/English; events with multiple functions (e.g. Poruwa ceremony, reception, homecoming); household-based guest lists; auspicious (nekath) times; LKR payments; event-day tools.

## Domain model (keep these names)
| Model | Notes |
|---|---|
| User | Host-side account. Guests are never Users. |
| EventMember | User ↔ Event. `role: OWNER \| COHOST \| HELPER`, `side` (e.g. bride/groom). |
| Event | `type`, `ceremony` (weddings/engagements: poruwa, hindu, church, nikah, civil, other), `slug`, `languages`, `status`, `plan`, `cardDesignId`. |
| Function | Sub-event with its own date, venue, auspicious time, dress code. |
| Template | Base invitation design. |
| Design | Design JSON + render URLs. |
| Household | Invite token, seat cap, side, tags, invited functions. The unit you invite. |
| Guest | Person within a Household. |
| RSVP | Guest × Function. |
| Question | Custom RSVP question. |
| Message | Outbound message: channel + delivery status. |
| Table / Seat | Seating plan. |
| CheckIn | Event-day arrival record. |
| Task | Checklist item. |
| BudgetItem | Budget line. |
| Vendor | Supplier. |
| Media | Uploaded photos/files. |
| Wish | Guest message to hosts. |
| Payment | LKR / card payments for plans. |

Don't rename these or introduce synonyms (no "Invitee", "Party", "SubEvent").

## Tech stack
- Next.js App Router + Server Actions, TypeScript strict
- Tailwind + shadcn/ui, Framer Motion
- MySQL 8 (utf8mb4_unicode_ci) + Prisma 7 (`@prisma/adapter-mariadb`; client generated to `src/generated/prisma`). Local setup: `npm install && npm run setup` (needs a local MySQL 8 on :3306, e.g. Homebrew; creates `.env.local`, migrates, seeds), then `npm run dev`
- Auth.js — email + password (Credentials, bcrypt) with JWT sessions; `requireUserId` re-checks the user exists. Magic link and Google behind `AUTH_EMAIL_LINK_ENABLED` / `AUTH_GOOGLE_ENABLED` (off by default); phone OTP later
- next-intl — locales `en`, `si`, `ta`
- Zod for all input validation, React Hook Form
- S3-compatible storage (Cloudflare R2) via `aws4fetch` (`src/server/storage.ts`); browser uploads use presigned PUTs
- Invitation designs: JSON (`src/lib/design/schema.ts`; a design is `{ version: 2, pages }`, each page the v1 single-card shape; the first page's `entrance` picks the guest page's opening scene: `envelope`, 3D `doors`, the three.js `gateway` (lazy-loaded `gateway.tsx`, falls back to doors), an illustrated scene `lamp`/`betel`/`airmail`/`ribbon`/`seal` (lazy-loaded `scenes.tsx`; listed in `SCENE_KINDS`, each needs a `guest.openHint.*`), or `none`, in `src/app/e/[slug]/envelope.tsx`), edited on a Konva canvas (`design/canvas.tsx`, client-only) → HTML (`designToHtml`, one renderer for preview and export) → PNG/PDF via headless Chromium (`playwright-core`, `src/server/render.ts`). Servers need `npx playwright install --with-deps chromium`. Not satori: it can't shape Sinhala/Tamil.
- Messaging: WhatsApp Cloud API (`src/server/whatsapp.ts`) + SMS behind `SmsProvider` (`src/server/sms`, Notify.lk); all sends go through `src/server/messaging.ts` (credits, opt-outs, dedupe, fallback). Channel credentials live encrypted in `ChannelAccount`, entered by platform admins (`PLATFORM_ADMIN_EMAILS`), not in env vars.
- Background jobs: Inngest (`src/server/jobs`, `/api/inngest`; locally `npx inngest-cli@latest dev` + `INNGEST_DEV=1`). Job logic lives in plain functions (`src/server/reminders.ts`) so it is unit-testable.
- Email: Resend HTTP API via `sendEmail` (`src/server/email.ts`); every outbound email to a guest or host is recorded as a `Message`. Without a key, emails are logged (dev / `EMAIL_LOG_ONLY=1`).
- Plans and payments: `src/lib/plans.ts` (plans, placeholder prices, household limits), payments.lk (Payable) hosted checkout (`src/server/paymentslk.ts`, `src/server/billing.ts`, webhook `/api/payments-lk/webhook`; the plan page also reads a returning payment back with `confirmPayment`). Keys in env (`PAYMENTS_LK_SECRET_KEY`, `sk_test_` = sandbox; `PAYMENTS_LK_WEBHOOK_SECRET`); without them `paymentsEnabled()` is false and publishing is free; prototype mode does not affect it. A payment becomes PAID only from the signed webhook or a server-side read, never from the browser's return. A FREE event is a draft: design and preview only (no PNG/PDF downloads while payments are on, `downloadsLocked`; preview links expire after 14 days). One checkout at a time (`startCheckout` reads open ones first); a plan only ever moves up.
- Links in messages, share links and QR codes are built with `appUrl()` (`src/lib/app-url.ts`) from `APP_URL` (set it at build and run time); never read `NEXT_PUBLIC_APP_URL` directly.
- Card text shrinks to its box (`fitDesignText` in `render-html.ts`; mirrored for Konva by `fittedSize` in `design/canvas.tsx`). Any new place that shows `designToHtml` output must run it (`<FitText>` or `FIT_TEXT_JS`).
- Times shown to people use `clockTime` (`src/lib/datetime.ts`, "2:46 PM"); never show `{{…}}` placeholders in the UI (resolve with `fillText`, name with `design.placeholder.*`).
- Counting: households = invitations, guests = named people, seats = seat caps plus plus-ones (`listTotals` in `src/lib/guests.ts`); a household has "replied" when it is attending or declined (`hasReplied`). Use these, don't recount in pages.
- Dates shown to people use `longDate` (`src/lib/datetime.ts`), never `Intl` `dateStyle` with a time (many browsers also lack Sinhala data, so both helpers spell Sinhala out) (Sinhala ICU prints the zone and old month names).
- Guest languages: a function's Sinhala/Tamil name is in `Function.translations` (read with `functionName(fn, locale)`); a language's own card is in `Event.cardByLanguage` (`event.cards[locale] ?? event.card`). Guest pages are the quiet version of the brand (`[data-guest]` in `globals.css`: plum on near-white, so the card is the loudest thing). `src/app/brand-fonts.ts` holds only the two brand fonts, because Next preloads what `global-not-found.tsx` imports on every page. Cards take Cormorant's italics from the page (`fonts.ts`, `e/fonts.ts`), so keep them there. Guest pages must define every font variable the theme's stacks use (`systemFontStyle`), or the whole stack is void.
- Guest page styles: `Event.page.style` (`PAGE_STYLES` in `src/lib/guest-page.ts`: `classic`, `velvet`, `lace`, `garden`). Classic is the quiet page; the others are a full invitation page (cover, bands, RSVP last) whose colours and display fonts are their own, set per `[data-style]` in `src/app/e/themes.css` with the `.g-*` classes, never brand tokens. Ornaments are CSS or small SVG (`public/guest/<style>.svg` behind the opening, or the host's `coverPhoto` under a wash of the style's colour); nothing large is animated (see the iPhone note). Photographs and clips for the backdrops and for the `ribbon` and `seal` openings are optional: sources go in `assets-src/guest` (its README has the Google Flow prompts), `npm run guest-media` converts them and writes `src/lib/guest-media.json` (a `<name>-wide` source is the landscape version, for screens wider than tall), and `backdropArt` / `sceneFilm` (`src/lib/guest-media.ts`) return nothing for a missing one, which keeps the drawn version. The `ribbon` and `seal` opening scenes take the style's colours from `STYLE_TONES` (`tone` on `<Envelope>`), which a test holds to `themes.css`. A new style is a token block there plus a name in `guestPage.styles.*`; a new section goes in `SECTION_KEYS` (`readGuestPage` adds it to saved pages).
- A household's note with its RSVP is a `Wish` (one per household, `saveNote`); sign-up source is `User.signupSource` (`signupSource()`).
- Visual system: tokens live in the `@theme` block of `src/app/globals.css`. Text sizes come only from the scale (`text-xs` 12px … `text-4xl`, `text-display`, `text-display-lg`; no arbitrary sizes, nothing under 12px; app body is `text-base`, secondary `text-sm`). Flame is a fill, never text on a light background (`text-flame-deep` there); on nelum or plum put `.on-brand` on the block, for a visible focus ring. Waiting or draft states are neutral (`muted`), never red or amber. `font-card` (Cormorant) belongs to invitation cards and opening scenes only, whose colours are the card's own, never brand tokens. Buttons use `<Button>` or the `.btn .btn-{primary,secondary,ghost,destructive}` classes, on every surface. Dashboard pages don't set their own `mx-auto`/page `max-w`; a full-width screen puts `data-wide` on its root. Headings go h1 (layout) → h2 → h3; `CardTitle` is an `h2` unless given `as`. Load card fonts with `fontsCssUrl(fontsUsed(design))`, or `<FontsWhenNear>` for cards far down a page; only the editor loads every font.
- Host app theme: `<html data-app>` (the `(app)` root layout) switches to the working version of the brand in `globals.css`: neutral canvas, borders and secondary text (pink only for the main action, the current place, links and progress), and a denser type scale (`text-base` 14px on a laptop, 15px on a phone; `text-sm` 13px; `text-xs` 12px, for chips and table headings). Use the semantic tokens (`bg-muted`, `border`, `text-muted-foreground`, `bg-accent`, `border-edge` for a secondary button's edge), not `bg-petal`/`bg-rice`, in the app. One primary button per view; repeated row actions are `outline`.
- Outlines: `border-input` is for fields only (3:1 against the page); chips, toggles and secondary buttons use `border-edge`, on every surface.
- Surfaces: one class each in `globals.css`, don't restate them: `.panel` (`.panel-pad`; `.panel-split` for a settings section, title left and fields right in a `max-w-lg` column), `.panel-link` / `.row-link` for hover, `.notice` (`-error`, `-success`), `.popup` + `.popup-item` (menus, selects, popovers; positioner `z-[90]`), `.overlay` + `.dialog`, `.tip`. Corners (`--radius` is 8px): controls `rounded-xl` (11px), rows inside a panel `rounded-lg` (8px), panels and dialogs `rounded-2xl` (14px), chips `rounded-full`. Shadows: `shadow-card`, `-soft`, `-raised`, `-float` only. Controls are 40px: `<Input>` as is, `<Button size="lg">` (`sm` only in the card designer and on event cards). `surfaces.test.ts` checks this. A form in a modal uses `<Sheet>` (`guests/sheet.tsx`: bottom sheet on phones, centred from 640px), not a side drawer. Text links and other targets under 40px get `.tap` (a 44px hit area on touch screens). Inputs, selects and textareas stay at 16px or iOS zooms the page on focus.
- Controls and feedback: use the app's controls, not native ones, on the host side: `Select` (written with `<option>` children; `onChange` gets `e.target.value`), `Checkbox`, `FileButton`, `Field`/`useBlurCheck` from `src/components/form.tsx`, `ColorField`, `DateTimePicker`. After a save call `toast()`; for an action that redirects, redirect to `…?flash=<key>` (`dashboard/flash.tsx`). Never `window.confirm`: `await ask(message, verb, destructive?)` with a message written as "Question? What will happen.". Submit buttons take `pending`. Icon-only `<Button>`s need an `aria-label` (it becomes the tooltip). Empty lists use `<EmptyState>`; long lists use `usePaged`/`<Pager>`; each new dashboard route gets a `loading.tsx` from `page-skeleton.tsx`. Field errors appear on blur and clear on edit (clearing on blur moves the form under the pointer).
- Page titles: each `page.tsx` exports `generateMetadata = pageTitle(namespace, key)` (`src/lib/page-title.ts`); the event layout adds the event's name. Give new pages one.
- Landing page: plans differ by household limit and by the features the admin switches per plan (`FEATURES` in `src/lib/plans.ts`); pricing lists come from `planHighlights`, so copy must not promise a per-plan feature that isn't one of those gated ones; the demo and gallery use real templates (`FEATURED` in `src/app/(marketing)/page.tsx`) with `Template.style` labels from `design.styles.*`; footer support contact comes from `SUPPORT_WHATSAPP` / `SUPPORT_EMAIL` (`src/lib/support.ts`).
- Invitation progress per household (`inviteStage`: not sent / sent / opened / replied) comes from `Household.sentAt`, `openedAt` and its RSVPs. wa.me sends can't be observed, so `markSent` records the host's click.
- Templates (`prisma/templates.ts`) are written once in English; `translate()` makes the Sinhala and Tamil versions (wording in `COPY`). After changing them: `TEMPLATES_ONLY=1 npx prisma db seed`.
- Tests: Vitest (unit/logic) + Playwright (e2e; fixtures via plain SQL in `e2e/db.ts` because Playwright loads specs as CommonJS and the Prisma client is ESM)

Root layouts: `src/app/(marketing)/layout.tsx` and `src/app/(app)/layout.tsx` (cookie locale, via `src/app/root-shell.tsx`) and `src/app/e/layout.tsx` (guest pages: must never read cookies/headers so they stay static). Unmatched URLs use `src/app/global-not-found.tsx`.

This is Next.js 16: request interception lives in `src/proxy.ts` (not `middleware.ts`). Check `node_modules/next/dist/docs/` before using any Next API from memory.

## Prototype mode
`PROTOTYPE_MODE=true` (default in `.env.example`) runs the app with zero external services, without deleting feature code (check `prototypeMode()` from `src/lib/flags.ts`):
- Uploads go to `.uploads/` via `/api/uploads` and are served from `/uploads/…` when R2 isn't configured; background removal is off.
- WhatsApp API, SMS, message credits/top-ups, the Messages tab and admin page are hidden or 404; the wa.me share button stays.
- Reminders and host summaries are email-only (logged without Resend), run by an hourly in-process timer (`src/instrumentation.ts`) and `after()`, not Inngest.
- Host side is English-only (guest pages keep si/ta).

## Rules
- **Guests never need an account.** They are identified by a signed, revocable per-household token in the URL. Revoking/rotating a Household token must invalidate old links.
- **Event scoping.** Every DB query in host areas must be scoped to an event the current user is a member of. Load events only via `requireEventAccess(eventId, minRole)` in `src/server/access.ts`; never inline the check, never skip it.
- **i18n.** All user-facing strings go through next-intl; never hard-code English in components. Add keys to all three locale files. Client components only receive the namespaces their section passes to `<ClientMessages>` (`src/i18n/client-messages.tsx`, usually in the section's `layout.tsx`) — add a new namespace there when a client component starts using it. Guest pages take the language from the URL and call `getTranslations({ locale })`; strings guests read (`guest.*`, `share.message*`) need real si/ta translations, not `[TODO]`.
- **Guest page cache.** `/e/[slug]` reads `getGuestEvent` (`"use cache"`, tagged). Any mutation that changes what guests see must call `updateTag(eventTag(eventId))` (and `slugTag(slug)` when a slug becomes taken).
- **Mobile-first.** Guest pages must work in WhatsApp's in-app browser and on low-end Android: small JS, no heavy client bundles on `/e/[slug]`, no features that break in in-app browsers.
- **Platform admin.** `/dashboard/admin` (overview, users, events, payments, platform settings) is for `PLATFORM_ADMIN_EMAILS` only. Its queries live in `src/server/admin-data.ts`, the one exception to event scoping: each calls `requirePlatformAdmin()` itself, is read-only, and never returns guest names or phone numbers. The two support actions are in `admin/actions.ts`: `setEventPlan` (any plan, up or down, no Payment row) and `setUserDisabled` (`User.disabledAt`: `currentUserId` and sign-in both refuse a disabled account; its events stay online; accounts on the admin list can't be disabled). Its sections are listed once, in `admin/nav-items.ts`, each in a group (activity, selling, setup); an admin's sidebar shows only them, on every dashboard page (tab strip on phones); an admin gets no host links or New event button, and `/dashboard` and `/dashboard/events` send them to the admin overview. Add a new section there, with an icon in `ADMIN_ICONS` (`dashboard/nav.tsx`).
- **Admin-controlled values.** Plan prices, household limits and each plan's features, the support contact and whether sign-ups are open live in the `Setting` table (shapes and defaults: `src/lib/settings.ts`), edited at Admin → Plans / Site. Server code reads them with `planInfo()`, `support()` and `getSettings()` from `src/server/settings.ts` (cached; a save calls `updateTag(SETTINGS_TAG)`) and passes the plan figures to `householdLimit`, `hasRoom`, `planFits` and `upgradePrice`; never read `PLAN_INFO` (the defaults) or `supportContact()` directly in a page or action. Client components get the figures as props. Guest pages read settings only in actions, so they stay static. List pages read `listQuery` (`src/lib/admin.ts`).
- **Error log.** Server errors reach Admin → Error log through `onRequestError` (`src/instrumentation.ts`). A `catch` that carries on calls `await reportError("[what] failed", e)` (`src/server/error-log.ts`) instead of `console.error`, with a label that has no ids or personal details in it beyond an event id. `recordError` never throws; what may be stored is decided in `src/lib/error-log.ts` (`scrub`: no query strings, credentials or phone numbers).
- **Plan features.** What a plan includes (`FEATURES`: downloads, reminders, import, seating, caterer, cohosts) is set at Admin → Plans and stored with the prices. Gate a feature in three places: the page (`<FeatureLock eventId plan feature>` instead of the feature), every action and route of it (`if (!(await eventHas(event.plan, "…"))) return fail("planFeature")`, `src/server/features.ts`), and any job that runs it. A FREE draft may try what any plan offers; data made before a plan lost a feature is kept. A new feature needs its name in `plans.features.*` and `marketing.pricing.features.*` (real si/ta), a default in `featuresSchema` (`src/lib/settings.ts`), and its gates. Only host-side features so far: gating something guests see must also be enforced where the guest page reads it.
- **Coupons.** Admins make them at Admin → Coupons (`Coupon`: percent or rupees off, optional uses and last day; switched off, never deleted). Rules live in `src/lib/coupons.ts`; checkout prices only through `priceWithCoupon` (`src/server/coupons.ts`), on the server, in both `checkCoupon` and `startCheckout`. A use is a PAID payment carrying the coupon. A coupon that brings the price to 0 gives the plan with a PAID `Payment` of 0, provider `coupon`, and no card checkout.
- **Server Components by default;** `"use client"` only for interactivity.
- **Server Actions:** validate every input with Zod and return a typed result (e.g. `{ ok: true, data } | { ok: false, error }`) to the UI — don't throw to the UI.
- **Folder layout:**
  - `src/app/(marketing)` — public marketing site
  - `src/app/(app)/dashboard` — host area (auth required)
  - `src/app/e/[slug]` — public event / invitation page
  - `src/app/api` — route handlers (webhooks, Inngest, auth)
  - `src/server` — db, auth, services (server-only code)
  - `src/components`, `src/lib`, `src/i18n`
- **Definition of done for each feature:** add tests for the core logic; run `npm run lint`, `npx next typegen && npx tsc --noEmit` (typegen creates the global `LayoutProps`/`PageProps` types) and tests; fix failures before finishing; add a short entry to `CHANGELOG.md`.

## Roadmap
- **Phase 1 — MVP**
- **Phase 2 — Convenience:** WhatsApp API, payments, co-hosts, check-in, seating, AI wording, full canvas editor
- **Phase 3 — Event platform:** budget, checklist, vendors, photo album, wishes, wallet passes, thank-yous

Don't build later-phase features early; leave room for them in the schema only where cheap.
