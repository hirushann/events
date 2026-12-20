@AGENTS.md

> **Current phase: Phase 1 — MVP (in progress).** Done: event management; template-based invitation design; guest page and sharing; guest list; RSVP; RSVP dashboard and email reminders. Pulled forward from Phase 2 by request: full canvas editor (Konva); WhatsApp API with SMS fallback and message credits (manual top-ups); reception seating (tables per function); plans and card payments through payments.lk (pay to publish). co-host invite links (event Settings → People, `src/server/cohost.ts`; signed with `Event.inviteVersion`, which removing a member bumps to cancel old links). The rest of Phase 2 (check-in, AI wording) stays parked. Update this line when the phase changes.

# Lotus & Lamp

The product is called Lotus & Lamp: the lotus and the oil lamp lit to open every Sri Lankan occasion. The name lives in `app.name` in `src/i18n/messages/{en,si,ta}.json` and stays in English in all three. The mark is a lamp flame above a lotus (`src/components/logo.tsx`, `src/app/icon.svg`, `src/app/apple-icon.png`, OG image `src/app/(marketing)/opengraph-image.png`); brand colours are deep green `#143d32`, brass `#b69658` and ivory `#faf8f5`, with Cormorant for the wordmark.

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
- Invitation designs: JSON (`src/lib/design/schema.ts`; a design is `{ version: 2, pages }`, each page the v1 single-card shape; the first page's `entrance` picks the guest page's opening scene: `envelope`, 3D `doors`, the three.js `gateway` (lazy-loaded `gateway.tsx`, falls back to doors), an illustrated scene `lamp`/`betel`/`airmail` (lazy-loaded `scenes.tsx`), or `none`, in `src/app/e/[slug]/envelope.tsx`), edited on a Konva canvas (`design/canvas.tsx`, client-only) → HTML (`designToHtml`, one renderer for preview and export) → PNG/PDF via headless Chromium (`playwright-core`, `src/server/render.ts`). Servers need `npx playwright install --with-deps chromium`. Not satori: it can't shape Sinhala/Tamil.
- Messaging: WhatsApp Cloud API (`src/server/whatsapp.ts`) + SMS behind `SmsProvider` (`src/server/sms`, Notify.lk); all sends go through `src/server/messaging.ts` (credits, opt-outs, dedupe, fallback). Channel credentials live encrypted in `ChannelAccount`, entered by platform admins (`PLATFORM_ADMIN_EMAILS`), not in env vars.
- Background jobs: Inngest (`src/server/jobs`, `/api/inngest`; locally `npx inngest-cli@latest dev` + `INNGEST_DEV=1`). Job logic lives in plain functions (`src/server/reminders.ts`) so it is unit-testable.
- Email: Resend HTTP API via `sendEmail` (`src/server/email.ts`); every outbound email to a guest or host is recorded as a `Message`. Without a key, emails are logged (dev / `EMAIL_LOG_ONLY=1`).
- Plans and payments: `src/lib/plans.ts` (plans, placeholder prices, household limits), payments.lk (Payable) hosted checkout (`src/server/paymentslk.ts`, `src/server/billing.ts`, webhook `/api/payments-lk/webhook`; the plan page also reads a returning payment back with `confirmPayment`). Keys in env (`PAYMENTS_LK_SECRET_KEY`, `sk_test_` = sandbox; `PAYMENTS_LK_WEBHOOK_SECRET`); without them `paymentsEnabled()` is false and publishing is free; prototype mode does not affect it. A payment becomes PAID only from the signed webhook or a server-side read, never from the browser's return. A FREE event is a draft: design and preview only (no PNG/PDF downloads while payments are on, `downloadsLocked`; preview links expire after 14 days). One checkout at a time (`startCheckout` reads open ones first); a plan only ever moves up.
- Links in messages, share links and QR codes are built with `appUrl()` (`src/lib/app-url.ts`) from `APP_URL` (set it at build and run time); never read `NEXT_PUBLIC_APP_URL` directly.
- Card text shrinks to its box (`fitDesignText` in `render-html.ts`; mirrored for Konva by `fittedSize` in `design/canvas.tsx`). Any new place that shows `designToHtml` output must run it (`<FitText>` or `FIT_TEXT_JS`).
- Times shown to people use `clockTime` (`src/lib/datetime.ts`, "2:46 PM"); never show `{{…}}` placeholders in the UI (resolve with `fillText`, name with `design.placeholder.*`).
- Counting: households = invitations, guests = named people, seats = seat caps plus plus-ones (`listTotals` in `src/lib/guests.ts`); a household has "replied" when it is attending or declined (`hasReplied`). Use these, don't recount in pages.
- Dates shown to people use `longDate` (`src/lib/datetime.ts`), never `Intl` `dateStyle` with a time (Sinhala ICU prints the zone and old month names).
- Guest languages: a function's Sinhala/Tamil name is in `Function.translations` (read with `functionName(fn, locale)`); a language's own card is in `Event.cardByLanguage` (`event.cards[locale] ?? event.card`). Guest pages must define every font variable the theme's stacks use (`src/app/e/layout.tsx`), or the whole stack is void.
- A household's note with its RSVP is a `Wish` (one per household, `saveNote`); sign-up source is `User.signupSource` (`signupSource()`).
- Visual system: tokens live in the `@theme` block of `src/app/globals.css`. Text sizes come only from the scale (`text-xs` 12px … `text-4xl`, `text-display`, `text-display-lg`; no arbitrary sizes, nothing under 12px; app body is `text-base`, secondary `text-sm`). Gold text under 24px on a light background uses `text-brass-deep`, not `text-brass`. Buttons use `<Button>` or the `.btn .btn-{primary,secondary,ghost,destructive}` classes, on every surface. Dashboard pages don't set their own `mx-auto`/page `max-w`; a full-width screen puts `data-wide` on its root. Headings go h1 (layout) → h2 → h3; `CardTitle` is an `h2` unless given `as`. Load card fonts with `fontsCssUrl(fontsUsed(design))`, or `<FontsWhenNear>` for cards far down a page; only the editor loads every font.
- Controls and feedback: use the app's controls, not native ones, on the host side: `Select` (written with `<option>` children; `onChange` gets `e.target.value`), `Checkbox`, `FileButton`, `Field`/`useBlurCheck` from `src/components/form.tsx`, `ColorField`, `DateTimePicker`. After a save call `toast()`; for an action that redirects, redirect to `…?flash=<key>` (`dashboard/flash.tsx`). Never `window.confirm`: `await ask(message, verb, destructive?)` with a message written as "Question? What will happen.". Submit buttons take `pending`. Icon-only `<Button>`s need an `aria-label` (it becomes the tooltip). Empty lists use `<EmptyState>`; long lists use `usePaged`/`<Pager>`; each new dashboard route gets a `loading.tsx` from `page-skeleton.tsx`. Field errors appear on blur and clear on edit (clearing on blur moves the form under the pointer).
- Page titles: each `page.tsx` exports `generateMetadata = pageTitle(namespace, key)` (`src/lib/page-title.ts`); the event layout adds the event's name. Give new pages one.
- Landing page: plans differ only by household limit (pricing copy must not promise per-plan features that aren't gated); the demo and gallery use real templates (`FEATURED` in `src/app/(marketing)/page.tsx`) with `Template.style` labels from `design.styles.*`; footer support contact comes from `SUPPORT_WHATSAPP` / `SUPPORT_EMAIL` (`src/lib/support.ts`).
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
