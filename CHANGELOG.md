# Changelog

## Unreleased

### Ready for testers
- App name is the placeholder "[Your app name]" everywhere (`app.name` in the three locale files, CLAUDE.md, `.env.example`). Placeholder logo (`src/components/logo.tsx`), favicon (`src/app/icon.svg`) and Open Graph image (`src/app/(marketing)/opengraph-image.png`) to swap later; title template, Open Graph and Twitter tags in the root metadata.
- Landing page: hero, how it works (design → share → RSVP → manage), feature highlights, a sample invitation rendered from the seeded Blush Garden template, FAQ, and a footer linking new plain-language Privacy and Terms drafts (marked as not yet reviewed by a lawyer).
- Settings: edit name and email (an email change needs the current password), change password, delete account (type DELETE). Deleting soft-deletes the events you own (guest links 404), removes memberships and anonymises the user row (`User.deletedAt`; payments keep their user), which signs the account out everywhere.
- Forgot password: `/forgot-password` emails a one-hour, single-use link (only a SHA-256 of the token is stored, in `VerificationToken`); without an email key it's printed to the server log. Same answer whether or not the account exists; rate-limited.
- First run: a "Create your first event" card on an empty dashboard, and a "Getting started" checklist on the event overview (functions, design, guests, publish) until everything's done.

### Guest page 404s and first-run flow
- Unknown event slugs, languages the event doesn't offer and extra path segments under `/e/` now answer a real 404 status in production too: `src/proxy.ts` checks the slug and language (`guestRouteExists`, positive results cached 60 s) before the cached page shell is served.
- RSVP section waits for the request (`connection()`) before reading the clock, fixing a prerender error.
- "Get started" on the home page goes to sign-up instead of sign-in.
- E2E `full-flow.spec.ts`: register → wedding with two functions → template, text edit and photo → publish → five households and the sample CSV → personal-link and open-link RSVPs → dashboard counts and caterer PDF → sign out and back in.

### Prototype mode (`PROTOTYPE_MODE=true`)
- Zero external services, no feature code removed: `prototypeMode()` in `src/lib/flags.ts` switches things off or to fallbacks.
- Uploads without R2: signed same-origin PUT (`/api/uploads`, key/type/size bound, 5 min) into `.uploads/` (gitignored), served from `/uploads/…`; design images and guest-page music accept those paths; the renderer inlines them like template art. Background removal off.
- WhatsApp API, SMS, credits and top-ups hidden: no Messages tab, no "Send WhatsApp invitation" or message status in Guests, admin page and webhook 404, their actions refuse. The wa.me share button stays.
- Reminders email-only (logged without Resend): "Send reminder now" runs with `after()`, and an hourly in-process timer (`src/instrumentation.ts`, from 08:00 Sri Lanka time) replaces the Inngest cron for scheduled reminders and host summaries.
- Host side English-only (language switchers hidden, host locale forced to en); guest pages keep si/ta.
- Settings page: account name/email and sign out; the "coming soon" stub is gone and the admin link only shows when the admin page has something to manage.

### Smaller client message bundles
- Client components get only their section's namespaces (`<ClientMessages>` in each section's `layout.tsx`, plus errors/languages) instead of every string in the app.

### Fixes
- A valid session for a deleted account looped between /login and the dashboard; /login and /register now use the same account check as `requireUserId`.
- e2e auth users are scoped per run, so parallel projects don't delete each other's users.

### Email + password sign-in
- Auth.js Credentials provider with bcrypt (cost 12, `User.passwordHash`); register (`/register`: name, email, password, confirm) and login pages with Zod validation and per-field messages. One message for wrong email or password; constant-time check for unknown emails.
- Rate limits: 10 login attempts per email and 30 per IP per 10 minutes; 10 sign-ups per IP per hour.
- Sessions switched to JWT (required by Credentials). `requireUserId` now also checks the user still exists, so deleting an account signs it out; the dashboard layout uses it.
- Magic link and Google hidden behind `AUTH_EMAIL_LINK_ENABLED` / `AUTH_GOOGLE_ENABLED` (off by default); their code is unchanged.
- Seed sets a demo login and prints it (`dev@example.com` / `demo-wedding-2027`); `npm run setup` also runs `prisma generate`.
- Tests: credentials, hashing, schemas, login/register actions; Playwright `e2e/auth.spec.ts` (register, sign out/in, errors, cross-host 404). Playwright loads `.env.local` and sends a per-run client IP so re-runs don't hit rate limits.

### Local development
- `npm run setup` (`scripts/setup.mjs`): creates `.env.local` from `.env.example` with a fresh `AUTH_SECRET` if missing, starts Docker MySQL (`--env-file .env.local`, waits until healthy), applies migrations, seeds.
- `.env.example` now matches local defaults (MySQL on 3307, `EMAIL_LOG_ONLY`, `INNGEST_DEV`, `PLATFORM_ADMIN_EMAILS`) and marks each variable required / recommended / optional / unused; the unused `INVITE_TOKEN_SECRET` is gone.
- `EMAIL_LOG_ONLY` accepts `true` as well as `1`; an empty `RESEND_API_KEY` now falls back to logging like an unset one.

### Phase 2 (pulled forward) — WhatsApp, SMS fallback, message credits
- WhatsApp Business Cloud API on one platform number (`src/server/whatsapp.ts`): credentials entered by platform admins (`PLATFORM_ADMIN_EMAILS`) in Settings → Platform settings, stored AES-GCM encrypted (`ChannelAccount`, `src/server/secrets.ts`), with a connection test. Per-host numbers later use the same model (scope = event id).
- Invitations from the Guests tab (bulk "Send WhatsApp invitation"): approved templates in the household's language (codes configurable), card image header (signed card URL that works for password-protected events), names/date, quick replies Attending / Not attending and an "Open invitation" button to the personal link via `/i/<token>`. Template definitions and en/si/ta wording in `docs/whatsapp-templates.md`.
- Webhook `/api/whatsapp/webhook` (verify token + `X-Hub-Signature-256`), processed by the job runner: sent/delivered/read/failed recorded on Message (never moves backwards), status per household in the Guests table, log on the new Messages tab. Quick replies record an RSVP for every household member when the event has a single function, otherwise reply with the link; STOP/START (en/si/ta) opt a phone number out/in across events (`Household.optedOutAt`).
- Schedules per event (`Event.messagingSchedule`): reminders to non-responders N days before the deadline and a day-before message with a map link for attendees, run by the daily job and sent in paced batches (20 per step, 1 s apart, one sender per event).
- Message credits (`Event.messageCredits`): WhatsApp 1, SMS 2; charged atomically per send, refunded when the provider rejects it (also on async failures). Sends are refused up front when the balance can't cover them, and stop mid-batch if it runs out. Top-up: credit packs on the Messages tab create a pending manual Payment; a platform admin approves it and the credits are added once (`Payment.credits`, `Payment.plan` now optional). Pack prices are placeholders.
- SMS fallback behind `SmsProvider` (`src/server/sms`): Notify.lk (unicode for Sinhala/Tamil) and a log-only provider; used when a number isn't on WhatsApp (errors 131026/131030/131049, sync or via webhook) or WhatsApp isn't connected. SMS texts and WhatsApp chat replies in en/si/ta.
- Verified end to end against a mock Graph API: send, sync and async SMS fallback, read receipts, forged signature rejected, quick reply, STOP, top-up approval, scheduled reminders, credits arithmetic.

### Phase 2 (pulled forward) — canvas editor
- Free-form editor on Konva (`react-konva`, loaded only on the Design tab): drag, resize, rotate (snaps to 45°), snap guides to page edges/centre and other elements, layers panel (select, lock, reorder), lock, group/ungroup, undo/redo (100 steps), zoom (buttons, keys, pinch), copy/paste/duplicate, arrow-key nudge. Shortcuts listed under the canvas.
- Add text (heading/body), monogram, boxes, circles, lines, uploaded images and a library of 11 stickers/ornaments (8 new original SVGs: divider, corner, flower, kolam, oil lamp, rings, heart, sparkle). Image background removal via remove.bg behind `FEATURE_BG_REMOVAL=1` (+ `REMOVE_BG_API_KEY`, needs R2); only our own uploads are sent.
- Multiple pages per design (up to 10, same size) and formats: invitation card, save the date (4:5), story (9:16), square post, thank-you card (landscape). "Adapt to format" copies a design into another size and reflows elements (relative centres, uniform scale, full-width bands stay full width). Blank designs in any format; templates always add a new card. PNG per page, PDF of all pages.
- Brand kit per event (`Event.brandKit`: palette, heading/body fonts, monogram): text roles (heading/body/monogram, or by size) restyle every design; Sinhala/Tamil fonts are kept. A new kit starts from the design's own colours and fonts.
- Autosave (1.2 s after a change) with version history: one version per minute of editing, last 20 kept (`DesignVersion`), restore from the History tab.
- Same design JSON: each page is the v1 design (plus editor-only `name`, `locked`, `groupId`, text `role`); a saved design is `{ version: 2, pages }`. v1 rows were wrapped by the migration and v1 input is still accepted. `Design.format`, `Design.name`. The guest card is the most recently edited card-format design.
- Tablets: canvas full width below 1024 px with properties under it, larger handles on touch screens, pinch zoom.

### Phase 1 — publish switch
- Events start as Draft and guests can't see them: `/e/[slug]`, language and personal links show "This invitation isn't ready yet" (en/si/ta), with a generic link-preview title and no card or details in the HTML. RSVPs, open-link sign-ups, the calendar file, reminders and daily summaries all wait for publishing.
- Event header: **Preview** (a per-event `?preview=` key, HMAC of AUTH_SECRET; shows the page with a banner and skips the password) and **Publish** / **Back to draft** (COHOST+, expires the cached guest page). Share tab warns while the event is a draft.

### Phase 1 — RSVP dashboard and reminders
- RSVPs tab: households replied / guests coming / not replied; per-function attending · declined · awaiting (people, stacked bars); answers to every question (option counts with bars, text answers listed) from attending people only; breakdown by side and by tag; list of households that haven't replied with their last reminder. Refreshes itself every 15 s while visible (`router.refresh()` polling).
- Caterer report per function (`/api/events/[id]/caterer/[functionId]`, PDF via Chromium): headcount (adults/children), meal and other choice counts, dietary notes (`Guest.dietary` and text answers), who's coming by household.
- Email reminders on Inngest (`src/server/jobs`, served at `/api/inngest`): schedule as days before the deadline (`Event.reminderDays`, e.g. 14, 7, 2; sent ~08:00 Sri Lanka time), or "Send reminder now". Pending households with an email get one in their language with their personal link. Every email is a `Message` (QUEUED → SENT/FAILED, error kept); `kind` keys stop duplicates (`reminder:7d`, one "now" per household per hour). Sent/failed counts and recent failures on the RSVPs tab.
- Daily RSVP summary email to owners and co-hosts until the deadline (`Event.dailySummary`, opt-out in Settings); once per day per host.
- Email via Resend's HTTP API (`src/server/email.ts`, no SDK). Without `RESEND_API_KEY` emails are logged instead (dev, or `EMAIL_LOG_ONLY=1` for a local `next start`). Magic-link sign-in uses the same sender, so local sign-in works without Resend.
- Fix: signing in with a stale session cookie (expired or revoked session) failed with a server error; the adapter's `deleteSession` now tolerates a missing row.
- Seed: demo wedding has an RSVP deadline (31 Jan 2027), reminder schedule and example.com emails on two thirds of households.

### Phase 1 — RSVP
- Guest RSVP on `/e/[slug]` (personal link): each member × each invited function, Attending / Can't make it, one-tap "Everyone's coming". Guests can name extra people up to seat cap + plus-one (`Guest.addedByGuest`). Confirmation with summary, Google Calendar links and an `.ics` (`/e/[slug]/calendar?t=`); "Change my response" until the deadline, read-only after.
- Open link (host setting `Event.openRsvp`): name + phone → matched to a household by phone (any format) or a new `Household.selfAdded` one, then the normal form. Self-added badge in the guest list.
- Custom questions (Question model) on the RSVPs tab: short text, single choice, multi choice, yes/no; whole event or one function; required flag; reorder. Asked per attending person; answers on `Guest.answers` (event-wide) and `RSVP.answers` (per function).
- Server-side validation of every reply (`planRsvp` in `src/lib/rsvp-rules.ts`, also run in the browser for instant feedback); rate limits on replies, open-link lookups and the password gate (`src/server/rate-limit.ts`, in-memory).
- Guest strings in English, Sinhala and Tamil. Lighthouse mobile on a personal link: performance 96, accessibility 100.
- Playwright e2e (`e2e/rsvp.spec.ts`): personal link (4 people in under 30 s, change, .ics), required questions and plus-one, open link (new and matched phone). Fixtures in plain SQL (`e2e/db.ts`); `PLAYWRIGHT_BASE_URL` runs against an already-running app.
- Guest list Excel/PDF export: one column per RSVP question ("Name: answer" per member; function questions only for people attending it). The free-text meal column (`Guest.dietary`) only appears when someone filled it.
- Schema: `Event.openRsvp`, `Household.selfAdded`, `Guest.addedByGuest`, `Guest.answers`. Seed adds a meal question and a song question.

### Phase 1 — guest list
- Guests tab: households with members, side (bride/groom/host/friends), tags, invited functions, seats (+1), RSVP summary (attending/maybe/declined/awaiting, over invited functions only). Search, filters (side, tag, function, status) and sort; a table on desktop, cards on phones.
- Add/edit in a drawer (native `<dialog>`): name, phone, email, members, seats, plus-one, side, functions, tags. Removed members are soft-deleted so their RSVPs stay.
- Bulk: add tag, invite to a function, delete (soft), copy personal links. Per row: copy link, make a new link (rotates `inviteToken`; the old link stops greeting immediately), edit.
- Import CSV/.xlsx (`exceljs`, parsed on the server): column mapping guessed from headings, dry-run preview, duplicates by phone (normalised like WhatsApp numbers, against the list and within the file) skipped, downloadable error report CSV. Sample file at `/guest-list-sample.csv`.
- Export Excel and PDF (`/api/events/[id]/guests/xlsx|pdf`): household, members, functions, status, meal choice (`Guest.dietary`). PDF via the existing Chromium renderer (`htmlToPdf`).
- Schema: `Household.plusOne`. Personal link helpers (`newInviteToken`, `guestUrl`, `householdLocale`, `eventLanguages`) moved into `src/server/guest.ts`; the Share tab uses them.

### Phase 1 — guest page and sharing
- Public page `/e/[slug]` (and `/e/[slug]/si|ta`): envelope that opens on tap (Motion, reduced-motion aware) with optional background music and a mute button; card image; welcome, programme with nekath and countdown, venue with map and directions, dress code, FAQ, contact.
- `?t=<inviteToken>` greets the household and shows only the functions it's invited to. Personal links skip the password gate.
- Password gate (scrypt check, HMAC pass cookie tied to the current password). Protected events expose no names, card or OG image.
- Open Graph/Twitter tags with the rendered card (`/e/[slug]/card/<hash>.jpg`, JPEG, cached forever); real 404s for unknown events/languages.
- Static rendering: guest data is `"use cache"`d and tagged per event (`src/server/guest.ts`); every host change calls `updateTag`. ISR per URL with only the personal parts streamed. Lighthouse mobile 95–96 (en and si), accessibility 100.
- Separate root layouts: `(marketing)` and `(app)` keep the cookie locale; `e/` is static (no cookies) and uses system Sinhala/Tamil fonts. `global-not-found.tsx` for unmatched URLs.
- Host: "Guest page" tab (show/hide/reorder sections, titles, welcome, dress code, FAQ, contact, music upload) and "Share" tab (copy link, QR PNG, WhatsApp message per language, per-household personal links).
- Schema: `Event.page`. Uploads generalised to `createUpload` (images and MP3/M4A). `docker-compose.yml` takes `MYSQL_PORT`.

### Phase 1 — invitation design
- Design JSON schema with Zod (`src/lib/design`): canvas, palette, colour/image background, text/image/shape elements (position, size, rotation, font, colour, alignment). Colours can reference palette keys so palette swaps recolour everything.
- `{{hostNames}}`, `{{eventTitle}}`, `{{date}}`, `{{time}}`, `{{venue}}`, `{{address}}`, `{{nekath}}` fill from the event's first function, formatted in the design's language; lines whose placeholders are all empty are hidden.
- 12 starter templates (`prisma/templates.ts`, seeded): wedding, engagement, birthday, corporate; 9 English, 2 Sinhala, 1 Tamil; art in `public/templates/`.
- Template gallery with event type / language / style filters (`/dashboard/templates`, and the event's Design tab).
- Editor: live preview from the same HTML as the export, click-to-select, text content/font/size/colour/alignment/bold, palette presets and custom colours, replace images via presigned R2 upload.
- PNG and print PDF (vector, 5×7 in for 1080×1512) rendered with headless Chromium; cached in R2 keyed by a hash of design + event data and stored on `Design.renderUrls`. PNG re-rendered after each save for link previews. Renderer only loads Google Fonts and the R2 host.
- Schema: `Template.language`, `Template.style`.

### Phase 1 — event management
- Dashboard event cards: title, type, first function date, days to go (event time zone), RSVP progress (guests with any non-pending reply).
- 3-step create wizard (`/dashboard/events/new`): type + names, first function, languages + slug with live availability check. Creator becomes OWNER; title defaults to the names.
- Event pages with tabs (Overview, Design, Guests, RSVPs, Settings); Design/Guests/RSVPs are placeholders.
- Functions editor on Overview: add/edit/reorder (up/down)/delete; name, start/end, nekath time, venue, address, Maps link, dress code, notes.
- Settings: rename, change slug, page password (scrypt hash), RSVP deadline (end of day, event zone), soft delete (OWNER; slug renamed to free it).
- Schema: `Event.honorees`, `Event.passwordHash`, `Event.rsvpDeadline`, `Function.notes`.
- All mutations are Server Actions in `dashboard/events/actions.ts` with Zod + `requireEventAccess` (now deduped per request with React `cache`); `requireUserId` added.

### Phase 0 — foundation
- Stack installed: shadcn/ui, Motion, Prisma 7 (MySQL), Zod, React Hook Form, next-intl, Auth.js v5.
- `docker-compose.yml` with MySQL 8.4 (utf8mb4_unicode_ci) and Adminer; Prisma client singleton in `src/server/db.ts`; Auth.js tables migration.
- i18n: `en`/`si`/`ta` via cookie or Accept-Language (no URL prefix), language switcher, Noto Sans Sinhala/Tamil fonts. si/ta strings are `[TODO]` placeholders.
- Auth: email magic link (Resend) and Google; `/dashboard` guarded in `src/proxy.ts` and the dashboard layout.
- App shell: landing placeholder, login, dashboard with sidebar and mobile bottom nav.
- Vitest and Playwright smoke tests; scripts `typecheck`, `test`, `e2e`, `db:migrate`, `db:seed`.

### Data model
- Full Prisma schema for every domain model (later-phase tables included to avoid migrations): enums, soft delete on Event/Household/Guest, Household↔Function invitations join table, indexes. `Household.inviteToken` is `utf8mb4_bin` (hand-edited in the migration).
- Seed: demo user, wedding with Poruwa ceremony / reception / homecoming, 20 households, RSVPs. Re-runnable.
- `requireEventAccess(eventId, minRole)` in `src/server/access.ts`: the only way host code loads an event.
