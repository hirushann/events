# Changelog

## Admin accounts see only the admin menu

- A platform admin's sidebar is the admin menu on every dashboard page; the host's Events and Templates links and the New event button are gone for them. On a phone the bar holds Admin and Settings.
- Signing in, `/dashboard` and `/dashboard/events` take an admin to the admin overview. Hosts see no change.

## Clean-up

- Removed the starter template's unused images (`public/next.svg` and four others), seven message keys nothing reads, and nine exports nothing imports. `README.md` now describes this project. `samples/` is ignored by git.

## Guest pages: the photographs are in

- **Photographs:** Velvet, Lace and Garden pages now show a photograph behind the names, and the Ribbon bow and Sealed envelope openings are photographs that fade from closed to open (no clips yet). The pictures were made in Google Flow; sources are in `assets-src/guest`.
- **Landscape:** each picture has a 16:9 version (`<name>-wide`), shown on screens wider than they are tall; phones get the portrait one.
- **Readable names:** a photograph behind the names gets a wash of the style's colour (`.g-hero[data-art]` in `themes.css`).

## Guest pages: room for photographs and clips

- **Photographed openings:** the Ribbon bow and Sealed envelope openings play a real clip (or fade between two photographs) when their files exist, and each styled page shows a photograph behind the names. Until the files are added, the drawn versions are used, as before.
- **Adding them:** `assets-src/guest/README.md` lists the nine files and the Google Flow prompts for each; `npm run guest-media` (needs ffmpeg) converts them into `public/guest` and writes `src/lib/guest-media.json`. No pictures are in the repo yet.
- **How:** `backdropArt` / `sceneFilm` in `src/lib/guest-media.ts`; `Film` in `scenes.tsx` (a muted inline clip of 3 seconds, played by the tap); `Envelope` takes `film`.

## Guest page styles: cover photo, backdrops and two new openings

- **Cover photo** (Guest page tab → Page style, on Velvet, Lace and Garden): one photo behind the names on the opening screen, under a wash of the style's colour so the words stay readable.
- **Backdrops:** without a photo each style shows its own artwork behind the names: a dark flower (Velvet), a lace net (Lace), climbing leaves (Garden). Small SVG files in `public/guest`, still images.
- **Two new openings** (Design tab → How the invitation opens): **Ribbon bow**, a sheer bow tied across the screen that unties and falls away at a tap, and **Sealed envelope**, where the wax seal (the couple's initials) breaks, the flap lifts and the letter rises. On a styled page both are drawn in the page's colours and end on them, so the opening and the page are one piece; on a Classic page they are burgundy and ivory.
- **How:** `coverPhoto` in `guestPageSchema`; `STYLE_TONES` / `styleTone` in `src/lib/guest-page.ts` (a test holds them to `themes.css`); `ribbon` and `seal` in `ENTRANCES` and `SCENE_KINDS`, drawn in `scenes.tsx` (inline SVG, the same lazy chunk as the lamp, betel and airmail scenes); `Envelope` takes `tone`. No migration. Not yet checked on a real iPhone.

## Guest page styles: the page itself as the invitation

- **Guest page tab → Page style:** Classic (the page as it was, the default), or Velvet (deep wine and ivory), Lace (ivory and burgundy, script headings) and Garden (sage green, arches). A styled page opens with a full-screen cover (names, date, venue, a button down to the RSVP), then the card and a large countdown, then each section as its own coloured band, with the RSVP at the end. Sections fade in on scroll (not with reduced motion).
- **Two new sections:** Our story (text and one photo) and Gifts (a note). Both are shown only when filled in, on every style.
- **Colours for the day:** up to six swatches shown with the dress code.
- **Programme** on a styled page is a timeline with each function's time.
- **How:** `style`, `dressColors`, `story`, `storyPhoto`, `gifts` in `guestPageSchema` (`src/lib/guest-page.ts`; `readGuestPage` adds new sections to a page saved earlier, `titleLines` splits "A & B"); `src/app/e/themes.css` (tokens per `[data-style]`, CSS-only ornaments, no images); the styled layout in `guest-view.tsx`. The only new script on the guest page is a few inline lines for the scroll fade. No migration. Host labels in Sinhala and Tamil are still `[TODO]`.

## Plans: features the admin switches on and off

- **Admin → Plans and prices** has a Features table: tick what each paid plan includes. A larger plan always has everything a smaller one has (ticking carries upward, unticking carries downward; the server checks it too).
- **Six features can be switched:** PNG/PDF downloads, automatic RSVP reminders, guest list import, the seating plan, the caterer report, and co-hosts. By default every plan has all six, as before.
- **In the host app** an event on a plan without a feature sees it locked, naming the plan that has it, with a link to the Plan page (`<FeatureLock>`): the Seating tab, the reminder schedule, the import sheet, the caterer button, the co-host invite, the download menu. The actions, the download and caterer routes and the daily reminder job refuse as well (`planFeature`).
- **Drafts:** a Free event can't be published, so it may try any feature that some plan offers (downloads stay locked for Free while payments are on, as before). Once it is on a paid plan, only that plan's features work; what was set up earlier is kept, not deleted.
- **Home page and Plan page** list each plan's features from the same switches: the smallest plan lists its own, each larger one says "Everything in <plan below>, and:" plus what it adds. The line "Every plan has every feature" is gone from the pricing section.
- **How:** `FEATURES`, `hasFeature`, `planWith`, `planHighlights` in `src/lib/plans.ts`; stored with prices in the `plans` setting (a plan saved before this has everything on); `eventHas` in `src/server/features.ts`. No migration.

## Admin: an error log

- **Admin → Error log** (`/dashboard/admin/logs`): every error the server hits while showing a page, running an action or answering a route, plus the failures the code catches and carries on from (payments.lk checkout, password-reset email, WhatsApp reply, card render, daily reminders). Each distinct error is listed once with how many times it happened, when it was last seen, where, and the stack under "Technical details". Search, filter by kind, remove one entry or clear the log.
- The overview shows a warning with a link when there were errors in the last 24 hours.
- **What is kept out:** query strings (personal links carry the guest's token there), passwords in connection strings, bearer tokens and phone numbers are removed before saving. Redirects and not-found pages are not errors.
- An error not seen for 90 days is removed. If the database itself is down the log can't be written; the error is still in the server's console (`pm2 logs`).
- **How:** `ErrorLog` (migration `20261230200000_error_log`); `onRequestError` in `src/instrumentation.ts`; `recordError` / `reportError` in `src/server/error-log.ts`; cleaning rules in `src/lib/error-log.ts`.

## Admin sidebar: grouped, with its own navigation

- Inside `/dashboard/admin` the sidebar is now the admin area's own: "Back to my events", Overview, then three groups with icons: **Activity** (Users, Events, Payments), **Selling** (Plans and prices, Coupons, Templates), **Setup** (Site settings, Messaging). The host's links and the New event button are hidden there, so "Events" and "Templates" no longer appear twice.
- Outside the area, Admin sits under a divider below the host's links.
- The sidebar's list scrolls on a short window; Help and the account stay at the bottom.
- Groups and order live in `admin/nav-items.ts` (`ADMIN_GROUPS`, each item's `group`); the phone tab strip follows the same order.

## Coupons: discounts the admin gives

- **Admin → Coupons** (`/dashboard/admin/coupons`): make a code that takes a percentage or a rupee amount off a plan, with an optional number of uses and last day. The list shows how often each was used and how much it took off; a coupon can be switched off and on, not edited or deleted (payments point at it).
- **Checkout:** the plan page has a coupon field. Apply shows the new price; the server prices it again when the checkout starts, so the browser's figure is never trusted. It works on upgrades too (the discount comes off what the host would pay).
- **A 100% coupon** gives the plan without a card payment: a PAID `Payment` of LKR 0 with provider `coupon`.
- A use is a paid checkout, so an abandoned checkout doesn't spend a coupon. Admin → Payments shows the coupon and the discount.
- **How:** `Coupon` model, `Payment.couponId` / `discount` (migration `20261230180000_coupons`); rules in `src/lib/coupons.ts` (`couponProblem`, `applyCoupon`), lookup in `src/server/coupons.ts` (`priceWithCoupon`).

## Admin: left navigation and things the admin controls

- **Navigation:** inside `/dashboard/admin` the sidebar lists the area's sections under Admin (phones keep a tab strip). One list for both: `admin/nav-items.ts`. Each page's title is its section's name.
- **Overview:** a "Last 30 days" panel: new accounts, new events, rupees paid in, and sign-ups a day.
- **Plans and prices** (`/dashboard/admin/plans`): the LKR and USD price and the household limit of each paid plan. The home page, checkout, upgrade prices and the guest-list limit read them at once; each plan must cost more and hold at least as much as the one below. Payments already made don't change.
- **Site settings** (`/dashboard/admin/site`): support WhatsApp and email (used instead of `SUPPORT_WHATSAPP` / `SUPPORT_EMAIL` once saved), and a switch that stops new sign-ups (the register page says so and creates nobody).
- **Templates** (`/dashboard/admin/templates`): hide or show each template; cards already made from it are untouched. Re-seeding no longer brings a hidden template back.
- **How:** a `Setting` table (migration `20261230140000_settings`), shapes and defaults in `src/lib/settings.ts`, read through `getSettings()` / `planInfo()` / `support()` in `src/server/settings.ts` (cached; saving calls `updateTag`). The helpers in `src/lib/plans.ts` take the live figures as a last argument. Unit tests get the defaults from `src/test-setup.ts`.
- "Platform settings" (WhatsApp, SMS, top-ups) is now called "Messaging".

## A clean browser console

- **Dev server after a migration:** `src/server/db.ts` kept one database client across hot reloads, so after `prisma generate` every query on a changed model failed until the server was restarted. It now replaces a client from an older generation.
- **Guest page with an animated card:** no more hydration error (the card's markup is changed by its own fit script before React sees it, so that block is `suppressHydrationWarning`).
- **Animated card's inline script** is `BootScript` (`e/[slug]/boot-script.tsx`): a script tag in the server's HTML, an effect when React builds the card in the browser. React logged an error there and never ran it.
- **Home page:** `instant = false`, like its layout; it reads the session, which Next reported in prototype mode.
- **Draft preview** waits for the request before checking the preview key's age (Next reported `Date.now()` during prerender).
- **Messages page** checks access before its prototype-mode 404, as other event pages do (Next reported the layout's title).

## Admin: the whole platform in one place

- **`/dashboard/admin`** is now an area with tabs, for platform admins (`PLATFORM_ADMIN_EMAILS`, verified address) and a 404 for everyone else. It also works in prototype mode.
  - **Overview:** host accounts (and new this week), events (published / draft), households invited, rupees paid in, latest sign-ups and payments, events by plan, sign-up sources, messages by channel.
  - **Users, Events, Payments:** every account, event (owner, plan, status, households; published ones link to the guest page) and payment, newest first, with search, a status filter and 50 a page, all in the address (`?q=&status=&page=`).
  - **Platform settings** (`/dashboard/admin/settings`): the WhatsApp, SMS and top-up page that used to be the whole admin page; still off in prototype mode.
- Read-only, and no guest names or phone numbers. The queries are in `src/server/admin-data.ts`, the only ones not scoped to an event membership; each checks for a platform admin itself.
- Admins get an "Admin" link in the sidebar (phones: from Settings).
- **Two support actions** (`admin/actions.ts`, platform admins only):
  - **Change an event's plan** from the Events list: any plan, up or down, after a confirmation. No payment is taken or recorded; a paid plan must still fit the event's households.
  - **Disable an account** from the Users list (and enable it again): `User.disabledAt` (migration `20261230100000_user_disabled_at`). The account is signed out everywhere and can't sign in; with the right password the sign-in page says the account is disabled. Its events and guest pages stay online. Accounts on the admin list can't be disabled.

## The home page says what hosts get

- **Four facts under the hero** (`Glance` in `src/components/home/host.tsx`): three languages, one link per household, no app or account for guests, nekath times. The hero also says "Free to design. Pay when you publish."
- **A host section** (`Hosting`, `#hosting`, after the RSVP demo): a drawn sample of the replies page (head count per function, households replied / opened / sent, the reminder) beside six things the app does: guest list by household with import, who has opened the link, reminders, seating, co-hosts, PNG and print-ready PDF. The header links to it as "Features" on wide screens.
- Copy is in `marketing.glance` and `marketing.host` in all three languages.

## The host app: a neutral, denser working theme

- **Pink is for what matters.** The app and sign-in pages (`[data-app]` on `<html>`, set by `src/app/(app)/layout.tsx`) take a neutral canvas, hairlines and secondary text; nelum pink is left for the main action, the current place, links and progress. The landing page and guest pages are unchanged. `brand.test.ts` checks the app palette's contrast.
- **Type.** In the app only the page title (h1) and the logo use Yaldevi; section headings, card titles, dialog titles and numbers are Plus Jakarta Sans, semibold. The app's scale is one step denser: body 14px on a laptop and 15px on a phone, secondary 13px, labels 12px. Fields stay 16px on touch screens, so iOS does not zoom.
- **Quieter pieces.** Stat tiles are a label, a number and a small icon; the sidebar and account chip are lighter; status chips are smaller; secondary buttons have a light edge and a faint shadow, primary ones a little depth; shadows are finer; the modal backdrop is neutral, not plum.
- **Lists.** Functions are one divided panel with date, nekath and venue on a line; the guest table has small capital headings and roomier rows; Share rows use one primary button (Send next) with WhatsApp and Copy as secondary, side by side on a phone; event cards sit on a neutral ground.
- The getting-started panel is white with the steps in a strip below.
- **Landing page.** The page ground is a warm ivory, not a pink wash (`rice` is now `#fdf8f6`, `line` `#efe5e2`, in `brand.ts` and `globals.css`), and chips, toggles and secondary buttons have a light edge (`border-edge`) instead of a field's dark one.
- **Guest pages.** Headings are a weight lighter and a size smaller so the card stays the loudest thing; borders and secondary text are neutral; each function lists date, nekath and venue with matching icons; dress code sits in a card like the other sections; questions open with a plus, not the browser's triangle.

## Dashboard and admin: one look for every surface

- **Controls line up.** Buttons, inputs and selects are all 40px high with the same corner (`rounded-xl`), so a row of them sits on one line. Inputs are white, darken on hover and default to this size (no more `className="h-10"`).
- **Shared surfaces in `globals.css`.** `.panel` (+ `.panel-pad`, `.panel-split`), `.panel-link` and `.row-link` (the one hover for tiles and rows), `.notice`, `.popup` / `.popup-item`, `.overlay` / `.dialog` and `.tip`. Every menu, select list, popover, date picker, colour picker, tooltip and dialog now opens the same way, with the same shadow and layering. Shadows are the four named ones only; `surfaces.test.ts` holds pages to this.
- **Account settings and Admin** use the event settings layout: the section's title on the left, its fields (capped, not page-wide) on the right. Admin groups its fields, lists top-ups and sign-up sources as lists, shows amounts in the payment's currency and confirms saves with a toast.
- **Less empty space.** Empty states are shorter; section headings are one size (`text-lg`); small one-off buttons in page content are the standard size.
- **Smaller corners.** The radius scale is based on 8px: rows 8px, controls 11px, panels and dialogs 14px (they were 14, 20 and 25).
- **Add household is a modal, not a drawer** (`guests/sheet.tsx`, `.sheet`): centred on a laptop; on a phone it rises from the bottom with Save always in reach. Import uses the same modal.
- **Phones and Safari.** Every page checked at iPhone (WebKit) and 360px Android widths: nothing scrolls sideways. The homepage no longer fails to hydrate in Safari (its date label was formatted differently than on the server). Small links and compact buttons take a 44px thumb (`.tap`). The card designer's top bar is one row that scrolls sideways on a phone, so the card sits near the top. Share rows and the RSVP "by side" table fit a phone. The import box no longer zooms the page on focus.
- **Fixed:** "Done" on "Your invitation is live" did nothing if pressed while the page behind was still refreshing.
- Text selection and scrollbars take the brand's colours; the sidebar's sign-out is a standard icon button.

## A new brand: the Lit Petal

- **Mark, colours, lettering.** A lotus whose centre petal is the lamp's flame; nelum pink, flame, plum and rice in place of green, brass and ivory; Yaldevi, a Sri Lankan typeface, for headings. New icon, phone icon and share picture. One source for the colours and the petal's shape: `src/lib/brand.ts`, with tests for contrast and for leftovers of the old look.
- **Homepage.** New opening ("Every occasion, beautifully lit.") with three real cards: a wedding, a birthday and a company evening. The 3D pond, the small capitals above headings and the grain are gone. `heritage-suites.tsx` is now `designs.tsx` and `atelier-header.tsx` is `site-header.tsx`. "Use this design" starts the kind of event the design is made for (it always started a wedding).
- **Host side.** Sign-in pages share one shell (`auth-shell.tsx`) with the petal pattern. "Awaiting reply" and "Draft" are neutral instead of amber. Emails and receipts carry the brand; emails to guests stay quiet.
- **Guest pages** are the quiet version: plum on near-white. Invitation cards and opening scenes keep their own colours and lettering.
- **Fixed on the way.** The Guests page no longer scrolls sideways on a 1280px laptop, nor the designer on a phone. Sinhala times are spelled out (`clockTime`), so browsers without Sinhala data agree with the server.

## Fixes: password change, early taps, password reset; browser tests up to date

- **Changing the password** keeps the host on Settings with a "Your password has been changed." toast. Before, the page redrew with the old session, went to sign-in and landed on Events without a word. (`Flash` now also works when an action redirects to the page it came from.)
- **Opening an invitation:** a tap before the page's code has loaded (slow phones) is remembered and opens the invitation when it's ready, instead of being lost (`src/app/e/[slug]/early-tap.ts`). On the lamp entrance it lights the first wick.
- **Card editor on a slow connection:** editing while a save was still on its way could send two saves at once; the second was refused as "Someone else changed this design" and saving stopped until a reload. Saves now go strictly one after another.
- **Forgot password:** two people asking at the same moment could deadlock in MySQL and one saw an error page. The old link is now removed and the new one saved in separate steps.
- **Browser tests** match the current pages again, and a new one holds the scripts back and taps early.

## Templates for birthdays, almsgivings and company events

- **Three new live templates**, each in English, Sinhala and Tamil (`prisma/templates.ts`, new art in `public/templates/`):
  - **White Lotus** (almsgiving): white and saffron, "In loving memory of", an invitation to pirith and the almsgiving, three clay lamps and "May they attain the supreme bliss of Nibbana". Opens with the lamp, lit wick by wick.
  - **Balloons & Bunting** (birthday): bunting drops in, balloons float either side, confetti falls and the cake arrives last. No entrance; the card is the show.
  - **Gala Evening** (company event, and "other"): black and brass under an Art Deco fan, the company or event name as the headline, formal attire and "kindly reply on this page". Opens with the royal doors in deep green and brass.
- **No wedding wording outside weddings.** "Light the Lamp" and "Airmail from Home" are no longer offered to almsgivings, company events, birthdays or "other"; wedding-worded templates are for weddings, engagements and homecomings only. A test keeps it that way, and checks that every line of the Sinhala and Tamil versions is translated.
- **Gallery samples fit the occasion.** Outside an event the gallery and template preview fill a birthday card with "Senuli", an almsgiving with "Ananda Perera" and a company card with "Annual Awards Night" (`sampleData(language, eventTypes)`), not "Amaya & Dinuk".
- **Homepage.** The try-it demo offers the real templates made for the chosen occasion (it showed a drawn sample card for anything but a wedding), and the heritage suites include the three new cards, filled with that occasion's sample names. Suite thumbnails now fit their column instead of being cut off at 280px.
- Run `TEMPLATES_ONLY=1 npx prisma db seed` after deploying. The Sinhala and Tamil wording is a draft: have a native speaker read it, especially the almsgiving blessing.

## Homepage: every occasion, not only weddings

- **Hero.** "Invitations as considered as the occasion itself." The sample card turns through a wedding, a first birthday, an almsgiving and a company awards night (it holds still under the pointer, in a hidden tab and with reduced motion).
- **Occasion switcher** (was the wedding-only ceremony switcher, `occasion-switcher.tsx`, `occasions.ts`): Wedding, Homecoming, Birthday, Almsgiving and Company event, each with its functions, time, venue and dress code.
- **Try-it demo.** An occasion picker sets the fields ("Whose birthday is it?", "In memory of", "Company or event name"), the card's wording, its date and time, the seal and the WhatsApp preview, and starts the new event as that type. Real templates are offered for weddings only, because the seeded designs are all worded for a wedding; other occasions show the drawn sample card.
- **Wording.** RSVP preview writes to "the hosts", steps and pricing name more than weddings, and the FAQ opens with "Is it only for weddings?". All new text is in Sinhala and Tamil too (the site shows English while prototype mode is on).

## Launch: safer payments, closed security gaps, fewer dead ends

- **One payment at a time.** Starting a checkout first reads any open checkout for the event from payments.lk: one that went through is applied ("already paid") and one still processing blocks a second charge. The Plan page locks the form while a returning payment is confirmed, says plainly after a minute that it's slow (with the WhatsApp support link), and stops checking after ten minutes. A later, smaller payment never moves an event down a plan (`plansBelow`).
- **Shorter payment form.** Name (pre-filled) and an optional phone; the receipt goes to the account email, which the form names. The checkout description uses the translated plan name.
- **Publish re-checks the plan.** Publishing refuses when the guest list has outgrown the paid plan (`planOutgrown`) and links to the Plan page. After paying, "Publish the invitation now" opens the publish dialog (`?publish=1`, from any tab). The getting-started step goes to the Plan page when a plan is needed, and Publish says the starting price up front.
- **Plan usage on Guests.** With payments on, the Guests page shows invitations used against the plan, with an upgrade link near the limit; "plan limit reached" errors link to the Plan page. Share shows one "Publish to share" banner instead of a disabled button on every row.
- **Security.** Co-host invite links are signed with `Event.inviteVersion`, bumped when a member is removed, so a removed co-host's link stops working (migration `20261220120000_cohost_invite_version`). `safeRedirect` resolves the path and refuses another origin (tabs and newlines in "/\t/evil.com" got through before). Every response sends `frame-ancestors 'self'`, `nosniff`, a strict referrer policy (keeps `?t=` and preview keys out of Referer), HSTS and a permissions policy. Draft preview links expire after 14 days. With payments on, PNG/PDF downloads need a plan. Open RSVP respects the plan's household limit and takes at most 150 self-added households per event a day.
- **Guests on shared networks.** RSVP and "opened" rate limits are per invitation, with a high per-address ceiling, so a family replying from one mobile network isn't blocked.
- **No blank error screens.** Guest pages (`src/app/e/error.tsx`, in the guest's language), the host app and the marketing site have a "Try again" error page. The RSVP, open-RSVP, household and payment forms keep what was typed when the connection drops. The designer's autosave recovers from a failed save (it used to stop saving) and saves straight away when the tab is hidden or the editor closes.
- **Wording.** No more "storage not configured" or "job runner" in error messages; onboarding no longer promises design styles the gallery doesn't have.

## Launch: card payments through payments.lk

- **payments.lk replaces PayHere.** The Plan page creates a payments.lk (Payable) hosted checkout from the server and sends the host to it; the host pays there with 3D Secure and comes back to the Plan page. `src/server/paymentslk.ts` calls the REST API directly (no SDK): integer cents, an `Idempotency-Key` made from our Payment id so a retry never makes a second checkout, and the host's language (`locale`) for the checkout page.
- **Only verified payments count.** A payment becomes PAID from the signed webhook (`/api/payments-lk/webhook`: HMAC-SHA256 over the raw body, 5-minute window, rotated secrets accepted) or when the Plan page reads the payment back with the secret key (`confirmPayment`), so the plan changes as soon as the host returns without waiting for the webhook. The browser's return URL proves nothing. Both paths check the reference, payment id, amount, currency and test/live mode, and are safe to run twice. `payment.failed` and `checkout.expired` mark the payment failed; a later success on the same checkout still counts; a refund made in Payable's dashboard is recorded without taking the plan away.
- **Payments no longer depend on prototype mode.** With `PAYMENTS_LK_SECRET_KEY` and `PAYMENTS_LK_WEBHOOK_SECRET` set, publishing needs a paid plan, whether or not `PROTOTYPE_MODE` is on. Before, taking payments meant switching prototype mode off, which also turned on the untranslated Sinhala/Tamil host dashboard, the Messages tab and the Inngest-only reminders.
- Removed: `src/server/payhere.ts`, `/api/payhere/notify` and the `PAYHERE_*` settings (`.env.example` had them twice). Payment wording on the Plan page, receipts and the landing page names payments.lk.

## Pre-launch fixes, group H: controls and feedback

- **Styled controls.** The app's selects, checkboxes, colour pickers, file buttons and date fields are now its own components (`Select`, `Checkbox`, `FileButton` in `src/components/form.tsx`; `ColorField`; `DateTimePicker`, with a date-only mode for the RSVP deadline). `Select` is still written with `<option>` children. Guest pages keep the native language select on purpose.
- **Feedback after every save.** A toast confirms saving a household, function, question, table, guest page, settings, language cards, an applied template and taking an event back to draft. Actions that end in a redirect show theirs on arrival (`?flash=`, `<Flash>`).
- **Spinners and skeletons.** `<Button pending>` shows a spinner and blocks a second press; submit buttons use it. Every dashboard route has a loading skeleton shaped like its page (table, form, board, designer).
- **Confirm dialogs.** The browser's `confirm()` is gone: `ask()` / `confirmAction()` (`src/components/confirm.tsx`) open a dialog whose title is the question and whose body says what will happen. **Undo** is offered after taking an event back to draft, deleting households and deleting an event.
- **Empty states.** `EmptyState` has a small lotus drawing, one sentence and one primary action; functions and RSVP questions use it too.
- **Validation on blur.** Household, question, event settings, sign-in, register and reset forms check a field when you leave it, with messages that name the field ("Household name is needed."). A message clears as soon as the field is edited.
- **Tooltips.** Every icon-only `<Button>` with an `aria-label` shows it as a tooltip (`tip` overrides the text).
- **Help menu.** A "?" in the app shell: six short guides, the designer's keyboard shortcuts, and WhatsApp / email support when `SUPPORT_WHATSAPP` / `SUPPORT_EMAIL` are set.
- **Long lists.** The guest list, Share and the seating waiting list show 50 (25 for seating) at a time with a pager; the guest list's column names and the bulk bars stay in view; Share gained select-all with "Mark as sent / not sent"; seating gained a search box. Checked with 420 households.

## Pre-launch fixes, group G: visual system

- **One theme.** `globals.css` now holds the tokens for the landing page, the app and guest pages: a type scale of ten sizes (`text-xs` 12px to `text-4xl`, plus `text-display` and `text-display-lg`; Tailwind's other sizes are switched off), shadows (`shadow-card`, `-raised`, `-paper`, `-float`), motion (`--ease-brand`, `--duration-quick`, `--duration-slow`) and the brand colours.
- **Larger text.** App body text is 16px and secondary text 14px; nothing in the app, on guest pages or in landing-page labels is under 12px. The miniature invitation drawn in the landing hero keeps its scaled-down type.
- **Readable gold.** Small gold text on light backgrounds uses the new `brass-deep` (#7a5f24, 5.7:1 on ivory). Brass stays for decoration, large text and text on the deep green.
- **One button set.** `.btn` with `btn-primary`, `btn-secondary`, `btn-ghost`, `btn-destructive` (plus `btn-link`, `btn-inverse` for dark backgrounds) and sizes `btn-xs` to `btn-xl`; `<Button>` and the landing-page and guest-page buttons all use it.
- **One page width.** Dashboard screens share one left edge and one maximum width; forms keep a readable line length inside it. The designer and seating use the full width (`data-wide`).
- **Heading order.** Card titles are real headings (`<CardTitle as>`), designer panels are `h2`, the Guests tab has a section heading; no screen skips a level.
- **Template fonts on demand.** The gallery, event list and read-only design page request only the fonts their cards use; the landing page adds the template stylesheet when the template sections come near the viewport (`<FontsWhenNear>`).
- Fixed along the way: select text clipped in the designer toolbar, Add buttons and colour labels that no longer fitted, a truncated note on the overview tiles.

## Unreleased

### Pre-launch fixes, group F: landing page
- **Pricing copy (F1):** every plan has every feature, so the cards now list the same four lines and differ only by the household limit (read from `src/lib/plans.ts`). "Priority help from our team" is gone: nothing in the app provides it.
- **Free to design (F2):** "Free to design. Pay when you publish." sits by the pricing heading and under the closing call to action, with "Pay by Visa or Mastercard on PayHere's secure page." below the plans. No refund line yet (policy not decided).
- **Real templates (F3, F4):** the try-it demo offers the five featured templates and shows the chosen one filled with the typed names, date, time and venue; "Make this invitation" starts the event from it. The made-up styles are removed. The gallery's filters and labels are the templates' own styles from the database, named as in the app (Traditional, Playful, Modern).
- **Four layers (F5):** the pinned section is about half as long (190vh, was 360vh) and each layer's name is a button (numbered buttons on phones).
- **Wording (F6):** "nekath" everywhere, and times as "9:41 AM".
- **Signed in (F7):** the header, hero, closing call to action, footer and legal pages show "Go to dashboard".
- **Footer (F8):** an About paragraph, and a Help column with WhatsApp and email that appears once `SUPPORT_WHATSAPP` / `SUPPORT_EMAIL` are set. One footer for the home and legal pages.
- **Page titles (F9):** "Guests · {event name} · Lotus & Lamp" on every event tab, and a title on every other page (`pageTitle` in `src/lib/page-title.ts`).

### Pre-launch fixes, group E: guest page
- **Lamp opening (E1):** the names and "Touch each wick to light the lamp" are bright; unlit wicks have a pulsing ring; a tap anywhere on the bowl lights the next wick.
- **Open button (E2):** every opening scene shows an "Open the invitation" button after 5 seconds.
- **No blank start (E3):** the names and a loader show while a scene loads; draft and password-protected pages show the mark while they are checked.
- **Brand look (E4):** the page below the card is set in Cormorant Garamond and Plus Jakarta Sans on ivory, with brass-edged cards and deep green buttons like the home page demo. The Times fallback came from a font variable the guest layout never defined, which voided the whole font stack.
- **RSVP (E5–E8):** "Everyone's coming" / "No one can come" only show for two or more people. The confirmation lists each person with "Attending" or "Can't make it" per function. Guests can add "A blessing for the couple" (other events: "A note for the hosts"), saved as one `Wish` per household and listed on the host's RSVPs tab. Petals fall on the thank-you when someone is coming (off for reduced motion).
- **Calendar (E9):** each function in Programme has "Add to Google Calendar" and ".ics" (`/e/:slug/calendar?f=<functionId>`).
- **Countdown (E10):** days, hours and minutes to the first function, under the title.
- **Before publishing (E11):** the publish dialog lists what is still empty (welcome message, dress code, contact) with a link to the Guest page tab.
- **Languages (E12, E13):** functions can have a Sinhala and a Tamil name (`Function.translations`), used on the page, RSVP, countdown and calendar. A card can have its own version per language (`Event.cardByLanguage`; Design tab → Languages), started from the template's translation when there is one. Dates use `longDate`: "2027 පෙබරවාරි 14, ඉරිදා", with no time zone.
- **Draft preview (E14):** language links keep `?preview=`, and the tab shows the event's name.
- **Not ready / not available (E15):** both pages carry the mark and say what to do, in the guest's language (all three when unknown).
- **Sign-ups from invitations (E16):** "Create your own invitation" carries `ref=invite:<slug>` through `/start` and sign-up into `User.signupSource`; totals per source are on the admin page.
- Migration: `20261214190000_guest_languages`.

### Pre-launch fixes, group D: guests, share, RSVPs, seating
- **Send next (D1):** the Share tab has a queue that opens each household's WhatsApp message in turn, with Skip. The wa.me links already used the household's phone number; that is unchanged.
- **Sent, opened, replied (D2):** each household shows how far its invitation has got, on Share (chips and totals) and Guests. Sent = the host pressed WhatsApp or "Send next" (or "Mark as sent" after copying the link), or an API invite was queued. Opened = the personal link was opened in a browser (link previews fetched by chat apps don't count). Replied = attending or declined, the same rule the RSVPs tab uses. A new personal link starts over. Migration `20261214150000_household_tracking` (`Household.sentAt`, `openedAt`).
- **Drafts (D3):** Copy and WhatsApp are replaced by a disabled "Publish first" on Share and Overview until the event is published.
- **WhatsApp reminders (D4):** the RSVPs tab has the same queue for households that have not replied, next to email reminders. Each one is recorded as a `Message` (`reminder:whatsapp`), so the list shows when a household was last reminded; a household reminded in the last day is left out of the queue.
- **Open RSVP link (D5):** the server already refused a phone number that is on the guest list without showing or changing anything (covered by a test); guests saw a generic error, and now see "use the personal link the hosts sent you".
- **Empty states (D6):** with no guests, RSVPs says "Add guests to see replies here" and Seating says to add guests, in place of "Everyone has replied" / "Everyone who's coming has a seat".
- **Counts (D7):** households (invitations), guests (named people) and seats (seat caps, plus a plus-one) are defined once (`listTotals`) and shown as "1 household · 1 guest · 2 seats" with an explanation; Overview and the events list say "0 of 1 guest replied".
- **Maybe (D8):** the Guests filter no longer offers "Maybe" unless an existing reply has it; guests can only answer Attending or Can't make it.
- **Guests (D9, D10):** saving a household shows a toast; the three row icons have tooltips. Import has a drop zone, and rows can be pasted straight from Excel or Google Sheets; both go on to the existing column matching and preview.
- **Seating (D11, D12):** the title is the function's name ("Poruwa ceremony seating"), with the function picker labelled. New: a printable chart (tables with their guests, then guests A to Z) and a per-table guest list as Excel.
- **Guest page tab (D13):** section titles show as text with "Edit title" and "Use default". The phone preview shows from 1024px wide and reloads on each save; Save sits above it (below the form on small screens), so it no longer covers fields.
- **Event settings (D14):** one form with one "Save changes"; a field with a problem shows its own error and the rest still save. Changing the password no longer means retyping it: leave it empty to keep it, or tick "Remove the password". New **People** section: the owner makes a co-host invite link (valid 7 days) to send themselves; whoever opens it signed in joins as co-host; the owner can remove people.

### Pre-launch fixes, group C: card designer
- **Layout (C1, C2, C9, C12):** the Design tab uses the full window: tools on the left, the card in the middle, properties on the right, each scrolling on its own, with the whole card visible on load (the card is sized to the window height, about 42% on a 1000px-tall window, larger on taller screens). A skeleton with "Loading your design…" shows while the canvas loads. The toolbar stays on one row (it scrolls sideways on narrow screens). Shortcuts moved into a "?" popover.
- **No curly-brace tokens (C3, C4):** the text panel shows the value with a "Filled from your event" chip and a "Change in event details" button; "Write my own text" replaces it with plain text. Text that mixes details and other words shows the details as `[Venue]`. Lines whose details are empty are hidden on the canvas; the panel lists them under "Not on the card yet" with "Add address" / "Add auspicious time". The Arrange list names layers by what they show.
- **Auspicious time (C5):** a template's auspicious-time line is left out when the event's ceremony has none (church, nikah, civil; `skipsAuspicious`), and the `{{nekath}}` detail is blank for those events.
- **Times (C6):** `clockTime` gives "2:46 PM" on cards, the guest page, RSVP and messages. The guest page adds "Sri Lanka time" only when the guest's own time zone differs (`ZoneNote`).
- **Labels and menus (C7, C8, C10, C13):** "Text style", "Make a save-the-date, story or post from this", "Arrange". "Guests see this card" is a status badge. PNG and Print PDF are under **Download**; deleting the design is under **More**, labelled, with a confirmation. The zoom percentage has its own name and resets to 100%; palettes have readable names ("Ivory and gold").
- **Sparkles (C11):** page effects are drawn behind the card's text.
- **Touch (C14):** designer controls are at least 44px on touch screens.

### Pre-launch fixes, group B: first run and publish
- **Create event (B1–B4):** the name fields are "First name on the card" / "Second name on the card" with a swap button; the page title lines up with the form; step 2 has an optional end time; step 3 says what the language choice changes. Place search for Venue was skipped (no provider chosen).
- **Design tab (B4, B5):** templates come first, in the event's languages first; "Start from a blank design" sits below.
- **Getting started (B6):** every event tab except Overview shows a slim progress bar with the next step until all four are done (`GettingStartedBar`; `loadSteps` is shared with the Overview card).
- **Templates (B7, B10):** thumbnails fill their tiles (`DesignThumb` without a width scales to its column). Filter options show counts, and options that would show nothing are left out; an empty result has a proper empty state with "Clear filters". Filter links on the Design tab keep `?new=1`.
- **Choosing a template (B8, B9):** "Use this template" plays the opening with the event's names, then offers "Keep this design" / "Try another"; nothing is created until Keep. A template opened from the gallery can start a new event or be tried on one of your events.
- **Publish (B11, B12):** Publish asks first ("Publish without guests?" when there are none), then shows the live link with Copy, QR code and "Send on WhatsApp". `setPublished` returns the link, share text and QR.
- **Events list (B13, B14):** an event with no guests shows "Add your guests" in place of "0 of 0 guests responded"; long titles wrap to two lines.

### Pre-launch fixes, group A
- **Plans carry through sign-up (A1):** pricing buttons link to `/register?plan=…`; the plan is shown on the form and stored as `User.intendedPlan`.
- **Payment (A2):** PayHere hosted checkout on a new event **Plan** page. Designing and previewing are free; publishing needs a paid plan once PayHere keys are set (`PAYHERE_*` in `.env.example`). The server confirms payments from PayHere's signed notification, never from the browser's return. Prices are still the placeholder figures in `src/lib/plans.ts`. Migration `20261214100000_plans_and_billing` (plan enum `PREMIUM` → `HERITAGE`, `User.intendedPlan`, `Payment.billing`).
- **Plan limits and billing (A3):** Essential 100 households, Signature 400, Heritage unlimited, enforced when adding and importing households. Account settings show each event's plan and usage, payments, and a printable receipt per payment.
- **Stories hidden (A5):** the placeholder testimonials are off (`SHOW_STORIES` in the home page) until real ones exist.
- **Templates in Sinhala and Tamil (A7):** each of the five templates now has a Sinhala and a Tamil version (15 in all), set in fonts of that script. The wording is a draft and needs a native speaker's review. Run `TEMPLATES_ONLY=1 npx prisma db seed` to add them.
- **Long names (A8):** text that is too long for its box now shrinks to fit (wrapping onto more lines, never cutting a word, down to 40% of its size) in the editor, previews, the guest page and PNG/PDF exports. Cached card images re-render (`RENDER_VERSION` 3).
- **Doors entrance (A9):** `?replay` never matched (a `\b` inside a template literal reached the browser as a backspace), so a device that had opened an invitation once never saw an entrance again. Fixed; the host's preview link always plays the entrance, changing the entrance replays it for everyone, and the doors fall back to the envelope where CSS 3D is missing.
- **Public link without a personal link (A10):** the RSVP section now tells guests to open the personal link the hosts sent (or that their link no longer works), in all three languages. The Share tab leads with personal links; the general link says whether guests can reply from it.
- **Empty sections (A11):** guest page sections with no content (e.g. Dress code) are not shown.
- **Dates (A12):** a date and time picker replaces the browser's field for functions; past days cannot be picked and the server rejects them (`pastDate`).
- **Links (A13):** share links, QR codes and message links come from `APP_URL` (`appUrl()`), with a logged warning in production when it is unset.
- Not done, waiting on content: final prices (A4) and legal text (A6).

### Dashboard fixes
- **404 page:** branded (mark, wordmark, card) with buttons to your events and the home page. Strings are in `notFound.*`; the page stays static by asking next-intl for English explicitly. The same card (`NotFoundCard`) now shows when a host page is missing, e.g. a deleted event, in place of the framework default.
- **Account settings:** one Sign out per screen (the page's button now shows on phones only, where there is no sidebar), and a new **Plan** section listing the events you own with their plan. It says plainly that events are free for now and card payments are not available.
- **Page widths:** RSVPs uses the full width; event settings, account settings and Share are centred. The guest page editor shows the saved guest page in a phone frame beside it on wide screens, reloading after each save.
- **Overview link:** the guest page shows as the full link with Copy, WhatsApp and Open (`CopyButton` is now shared, in `src/components/copy-button.tsx`).
- **Icon buttons:** move up, move down, edit and delete have tooltips in the functions list, RSVP questions and guest page sections. Deleting a function already asked for confirmation; that is unchanged.
- **Getting started:** the header counts steps left ("2 steps left") in place of "Step 3 of 4", which was wrong when a later step was already done.
- **Events home:** "Days to next event" names the event under the number.

### Home page: a three.js pond
- The hero and the closing section now sit on a night pond drawn in three.js (`src/components/home/pond.tsx`): lotus blossoms, lily pads and clay oil lamps afloat on dark water, flames flickering and streaking across the ripples, fireflies above. The view follows the pointer and lifts as the page scrolls. The hero text and buttons are restyled for the dark scene; the line-drawn arches are gone.
- Everything is procedural (no textures or models), and three.js is fetched on demand through `PondCanvas`, so it is not in the first load. The scene draws only while on screen, caps the pixel ratio (1.5 on phones), uses fewer lights and fireflies on phones, and shows one still frame under reduced motion. Without WebGL, or on a lost context, the section's dark gradient stays.

### Name and brand: Lotus & Lamp
- The app is now called **Lotus & Lamp** (was Aradhana), an English name that travels: the lotus and the oil lamp lit to open an occasion. Changed in `app.name`, the WhatsApp share site name and the footer in all three locale files, `.env.example` and CLAUDE.md.
- New mark, a lamp flame above a lotus, replacing the placeholder envelope: `LogoMark`, `src/app/icon.svg`, a new `src/app/apple-icon.png`, and a redrawn OG image in the site's green, brass and ivory. The wordmark sets the ampersand in brass italic (`BrandName`), and the home page header now shows the mark too.

- Removed the eight door-and-frame templates (Royal Doors, Crimson Mandap, Ivory Chapel, Blush Promise, Confetti Party, Lotus Blessing, Midnight Gala, රන් දොරටු). The catalogue is now the four participatory templates plus Starlit Gateway. Designs already made from the removed ones are kept. The home page suites show the new templates.

### Four invitations guests take part in
- New entrances, drawn in SVG/CSS (`src/app/e/[slug]/scenes.tsx`, one chunk loaded on demand; if it fails the plain envelope opens):
  - **lamp**: a brass oil lamp in the dark; the guest touches each of the three wicks, and the last flame opens the invitation. The hint is also a button that lights the next wick, for keyboards and screen readers.
  - **betel**: a sheaf of betel leaves on a brass tray; a touch fans them apart and lifts the card out.
  - **airmail**: an airmail envelope with stamps and a Colombo postmark, addressed to the household; a touch tears the strip and the letter slides out.
  - **none**: no entrance, for cards that are the show themselves. Music then starts from the sound button.
- Templates: **Light the Lamp**, **Betel Leaf Welcome**, **Airmail from Home** (a handwritten letter on ruled airmail paper) and **The Wedding Times** (a newspaper front page; every line is editable text).
- Each scene has its own hint for guests (`guest.openHint.*`, en/si/ta), and a softer opening sound (no door boom).

- Fix: on iPhones the doors showed as a square over the arch (iOS Safari ignores `overflow` + `border-radius` for 3D children); the arch is now cut with `clip-path`. The page behind an entrance scene is dark, so Safari's bars match it.

### Trial: a three.js entrance
- New entrance **"gateway"** (`src/app/e/[slug]/gateway.tsx`): a WebGL colonnade of golden arches with drifting lights; on the tap the camera flies through into the glow, then the card arrives. Template **Starlit Gateway** uses it; hosts can pick it under "How the invitation opens".
- three.js is loaded on demand, only for cards with this entrance. Without WebGL, on a lost context, or if the download fails, the CSS doors take over. Pixel ratio is capped at 2 to limit memory on phones.

### Host dashboard polish
- **Sidebar:** a New event button, and an account block (name, email, sign out) at the bottom.
- **Events home:** a summary row (events, guests invited, replies, days to the next event).
- **Event overview:** stat tiles (days to go, invited, attending, awaiting reply), a guest page bar with an Open button, and quick actions to design, guests, share and seating. `rsvpProgress` now also returns `attending`.
- **Event settings:** grouped into General, Access and replies, and Notifications cards.
- **Share, Guest page, RSVPs, Seating tabs:** sections are now cards in the same style; Share puts the link and QR code side by side and adds a household search for personal links (shown above 8 households); Seating uses the shared stat tiles.
- **Guest list:** card-style table with clearer headers and row hover; a household invited to everything shows "All functions". New `StatTile` component.

### Seven more live templates
- Added **Crimson Mandap** (traditional wedding), **Ivory Chapel** (church wedding), **Blush Promise** (engagement), **Confetti Party** (birthday), **Lotus Blessing** (almsgiving), **Midnight Gala** (corporate) and **රන් දොරටු** (Sinhala wedding) to `prisma/templates.ts`. Each opens with the 3D doors in its own colours and has its own choreography; every event type now has a template. Production: `TEMPLATES_ONLY=1 npx prisma db seed`.

- Fix: animated cards crashed Safari on iPhones ("A problem repeatedly occurred"): each animated element was a card-sized GPU layer. The animation wrappers are now 0×0, and the card stays hidden until the entrance opens.
- Fix: the invitation entrance crashed on iPhones with iOS older than 15.4 (an unsupported `:has()` selector); entrance sound errors no longer stop the doors opening.

### Seating: simpler to use, more to customise
- **Set up the room in one step:** with no tables yet, the tab asks "how many tables, how many seats each" and creates them all (`createTables`).
- **"Seat everyone for me"** (`autoSeat`, `planSeating`): seats everyone still waiting, biggest households first, each at the first table that fits them whole; a household too big for any table is split. It reports how many were seated and how many are still waiting. **"Empty all tables"** undoes it (tables and layout stay).
- **Tap to seat:** tap a guest or a household, then tap a table. Tables that can take them light up. Dragging and the "Seat at…" pickers still work.
- **More shapes:** round, square, long and long-upright tables, with seats drawn along the right sides. **Room areas** (stage, dance floor, buffet, entrance, renameable) can be added and dragged like tables; they have no seats (`Table.shape = "zone"`, capacity 0) and aren't counted as tables.
- Taken seats show the guest's initial (hover for the name). The floor grows downward as tables are added, with a spare row to drag into.

### Seating: drag-and-drop floor plan
- The Seating tab is now a **floor plan** (migration `20261208100000_table_layout`: `Table.x`, `Table.y`, `Table.shape`). Hosts drag tables to arrange the room; positions snap to a grid, stay on the floor and are saved (`moveTable`). Tables are round or long, sized by their seats, with a dot per seat that fills as guests are seated. New tables are placed in rows until moved.
- **Guests are dragged onto tables**: a single guest, or a household's header to seat everyone together. Guests already seated can be dragged from the selected table's list to another table. The target table lights up, or shows red when it has too few free seats. Tapping a table shows who sits there, with rename, resize, shape and delete.
- Dragging is pointer-based (mouse and touch; on touch, rows drag by their grip so the page still scrolls). The "Seat at…" pickers remain, and arrow keys move a focused table, so everything works without dragging.

### Live templates: the "Royal Doors" entrance
- **All 13 starter templates are removed.** The catalogue (`prisma/templates.ts`) is now pre-made "live" templates, starting with one: **Royal Doors**. `npx prisma db seed` deletes templates that are no longer listed; designs already made from them are kept (unlinked).
- **Entrances.** A design's first page has an `entrance` (`envelope`, the default, or `doors`). With `doors`, guests first see tall carved doors with a gold seal showing the couple's initials, gold dust in the air and light leaking through the seam. A tap breaks the seal, the doors swing open in 3D onto rays of light, the view pushes through, and the card arrives from depth while its lines appear one by one. The scene takes its colours from the card's palette. It is CSS only (`Doors` in `src/app/e/[slug]/envelope.tsx`), so no 3D library is added to the guest page, and it respects reduced motion.
- **Sound** is synthesised with Web Audio (`entrance-sound.ts`): a boom, rushing air and a rising harp-like run, plus a fading chord when the host hasn't uploaded music. No audio files. The mute button covers it.
- **Editing.** The card inside is an ordinary design: every line, colour, image and animation is editable in the editor, and "How the invitation opens" (first page) switches the entrance. The host's Preview link replays the entrance every time (`&replay`).
- The home page's suites show only the filters that have a template.
- **Template preview.** Every template in the gallery has a Preview that plays it as a guest will meet it: the entrance with sound, then the live card (`/dashboard/templates/[templateId]/preview`). Opened from an event, it uses that event's names and dates and offers "Use this template". "Play again" replays it. The live card (`src/app/e/[slug]/live-card.tsx`) now sizes itself with a ResizeObserver, so it also works when it streams in hidden.

### Reception seating
- A new **Seating** tab (pulled forward from Phase 2), using the existing `Table`/`Seat` models, so no migration is needed. For each function (the reception is the default), hosts add tables with a name and a seat count, then seat guests from the "Waiting for a seat" list. That list holds everyone invited who hasn't declined, grouped by household, so a whole household can be seated in one pick. Guests who haven't replied, who declined later, or who were removed from the list are marked on the table. Stats show tables, seats, seated vs. attending, and how many are waiting.
- Rules (`seatGuests` and `freeSeats`): a guest sits at one table per function, and seating them again moves them. A table can't be overfilled. A table can't shrink below an occupied seat. Only guests of this event who are invited to that function can be seated. Co-hosts and owners edit; helpers can view.

### Every ceremony, nekath in the wizard, and "Made with Aradhana"
- **Ceremony style** for weddings and engagements (`Event.ceremony`, migration `20261205090000_event_ceremony`): Poruwa, Hindu, Church, Nikah, Registration or something else. Chosen in the wizard and changeable in event settings. It suggests the first function's name (Poruwa ceremony, Holy Matrimony, Nikah ceremony…). It also decides whether the wizard asks for an auspicious time: nekath for a Poruwa, muhurtham for a Hindu wedding, none for church, Nikah or registry weddings; a leftover time is dropped. Guests see a Hindu event's time labelled "Muhurtham". Rules in `auspiciousKind` (`src/lib/events.ts`).
- **Church template** "Chapel White" (cross, verse, Holy Matrimony wording, rings, "Reception to follow"; no nekath line) with a new `chapel` palette. The home page's suites get a "Church" filter. Run `npx prisma db seed` to add it.
- **Guest page branding** on free events: a footer "Love this design? Make it yours, free" (or "Create your own invitation") and "Made with Aradhana". It links through `/start` with the card's template (`tpl`), so the new host's event opens already on that design (`createEvent` takes an optional template key). Paid-plan events are unbranded.
- The seeded demo wedding is a Poruwa wedding whose card is linked to its template.

### Commercial-readiness pass: security, correctness, guest and host UX
- **Sessions:** `User.sessionVersion` (migration `20261204120000_session_version`) is stamped into the JWT; a password change or reset bumps it, signing out every other device (the current one is re-issued). Platform admin needs a verified email.
- **Guest RSVPs:** the open-RSVP lookup never hands out an invited household's link for its phone (`alreadyInvited`) and respects the password gate; `saveRsvp` locks the household row and refuses stale member lists; rate limits use the proxy's IP (`ipFromHeaders`), not a spoofable first `X-Forwarded-For` entry.
- **Messaging:** WhatsApp status webhooks update conditionally, so a repeated "failed" no longer refunds a credit twice or sends a second SMS; reminder runs are serialised per event.
- **Stats and imports:** caterer and respondent counts only include households still invited; phone numbers in every Sri Lankan format normalise the same way; a household with no members gets one named after it.
- **Invitation card:** `Event.cardDesignId` (migration `20261204150000_card_design_revision`) records which design guests see. New cards become it; "Use as invitation" in the editor switches it. Before, the card was "last updated", so re-rendering or a brand-kit restyle could swap it.
- **Design saves:** `Design.revision` makes autosave optimistic. A save from a stale tab, a co-host or after a brand-kit restyle is refused with "Reload to get the latest" instead of overwriting newer work.
- **Guest page:** personal envelope ("Dear … family"), seen-once envelope, focus and `inert` handling, a "No one can come" button, missing answers outlined and focused, function name and time on each reply, a clear message plus contact buttons for revoked links, language links that keep the personal token, and time zones on start times. Fixed dev hydration and `Date.now()` prerender errors.
- **Host app look:** the dashboard and sign-in pages use the atelier palette and type (Cormorant titles, Plus Jakarta Sans text, Ceylon green actions, brass focus rings) through the theme tokens. The logo is recoloured. Status badges, empty states and loading skeletons (`loading.tsx` per dashboard segment, which also clears Cache Components' blocking-route errors) are shared components.
- **Host UX:** event cards show the real invitation as a cover, with a countdown. The overview leads with the next setup step and one button. RSVP stats are big with a reply ring. Households that haven't replied get a one-tap "Nudge" WhatsApp link (their own link, in their language). A new event opens straight on the template picker. Event tabs stay in view on phones, and the custom-colour swatch no longer shows a misleading black.

### Local MySQL instead of Docker
- Removed `docker-compose.yml` (MySQL + Adminer). Local development uses a MySQL 8 installed on the machine (e.g. Homebrew) on :3306; `npm run setup` no longer starts Docker. Set `DATABASE_URL` in `.env.local` to your local credentials.

### Animated invitations
- Every element can have an entrance (fade, rise, drop, zoom, pop, slide in from either side, come into focus, wipe), a delay, and a gentle loop (float, pulse, sway, shimmer, slow spin); a page can have falling petals, confetti, sparkles or floating hearts. Set in the editor's property panel and page panel; "Preview animation" plays the page as guests will see it.
- Guest page: a card that moves is shown as live HTML (scaled by a few lines of inline script, fonts subset to the card's own characters) and waits behind the envelope until it opens; still cards keep the cached image. Reduced-motion settings turn it all off. PNG/PDF exports, thumbnails and link previews stay still.
- All starter templates now come with motion (staggered entrances; petals for floral, confetti for playful, sparkles for traditional). Re-run `npx prisma db seed` to update existing template rows.
- Lint ignores `.claude/**` (other sessions' working copies).

### New home page: the atelier
- Editorial "atelier" look: alabaster and cotton-paper cards with brass hairlines and a paper-grain overlay, Ceylon emerald and cinnamon accents (`--alabaster`…`--cinnamon` in `globals.css`), Cormorant Garamond over Plus Jakarta Sans on this page only.
- Motion sections in `src/components/home/` (`motion/react`, wrapped in `MotionConfig reducedMotion="user"`): hero with three scroll-parallax planes (Kandyan arches, a pointer-tilting card stack with wax seal and foil sheen, floating badges); a sticky "anatomy" that peels an invitation's four layers as you scroll; a "break the wax seal" previewer (names, date, nekatha, venue, style → envelope opens, card slides out, optional WhatsApp link-preview mock) whose "Make this invitation" still goes through `/start` into the wizard; a ceremony switcher (Poruwa, reception, homecoming); an RSVP simulator (meal, party size, blessing, a visual-only music wave); heritage suites built from real seeded templates with filters and an inspect drawer; a three-step process with a scroll-linked hairline; pricing with an LKR/USD switch; couple stories; an accordion FAQ.
- Prices and couple stories are placeholders, labelled as such on the page, until real ones exist. All text in en/si/ta (the whole `marketing` namespace now has Sinhala and Tamil).
- The templates stream in behind `<Suspense>`, so the rest of the page no longer waits on the database.

### Name: Aradhana
- The app is now called Aradhana (ආරාධනා, Sinhala for "invitation"), replacing the "[Your app name]" placeholder in the locale files, metadata, emails, OG image, `.env.example` and CLAUDE.md. Local database URLs add `allowPublicKeyRetrieval=true` so MySQL 8 logins work after a container restart.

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
