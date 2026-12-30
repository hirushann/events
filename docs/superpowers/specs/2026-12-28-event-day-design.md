# Event day: check-in at the door and the gift book

Status: draft, waiting for the owner's approval (28 December 2026). Nothing is built.

## Why

The app helps a family up to the day of the event, then goes quiet when they are under the most pressure. Two things
happen on the day that are done on paper now: someone at the door works out who has come and where they sit, and
someone later writes down who gave what, so the family knows what to give back at the next occasion.

## Goals

1. A cousin or a hall employee can start checking people in within a minute, without making an account.
2. A family is found and checked in within a few seconds, by name or by scanning.
3. The door keeps working when the hall's signal drops, and nothing recorded is lost.
4. The hosts see arrivals live on their own phones.
5. Writing down 200 gifts takes one sitting, not an evening.

## Not part of this

- Taking money or gifts online. The gift book is a private record only.
- Self check-in by guests, name badges, printing at the door.
- Visiting list, nekath alerts, dana sign-up, photo album. Separate pieces of work.
- Per-side privacy inside the gift book (see "Decisions for the owner").

## What would make it a failure

- A guest held up at the door because of a plan limit, a missing reply or a lost connection.
- A door helper seeing phone numbers, gifts or private notes.
- Gift amounts appearing anywhere a guest, a helper or an email could show them.

## How it works today

- `CheckIn` exists in the database (one row per Guest and Function) but no screen or code uses it.
- The `HELPER` role exists, but there is no way to invite one: invite links only make co-hosts. A helper would also see
  the guest list with phone numbers and personal links.
- Nothing works offline. The security headers already allow the camera for our own pages.
- iPhones have no usable built-in QR reader for web pages, so scanning needs a small library.
- There is nothing for gifts. This adds one new name to the domain model: **Gift**.

## Approaches for the door

| | What | Trade-off |
|---|---|---|
| A | Helpers sign up and get the `HELPER` role | Little to build. But every cousin and hall employee needs an account on the day, and helpers see phone numbers. |
| **B (recommended)** | A private door link the host sends on WhatsApp. No account. Opens one screen that can only check people in | A second kind of access to build and guard, so it is limited, expiring and can be turned off. |
| C | A separate phone app | Best offline and scanning, but two app stores, and nobody installs an app to stand at a door for two hours. |

## Design

### 1. The door link

- Hosts (owner, co-host) make it on a new **Event day** tab and send it on WhatsApp. Only for published events.
- The link is signed like co-host invites (`src/server/cohost.ts`), covering the event and a new `Event.doorVersion`.
  "Turn off door links" raises the version, which stops every link and every phone already using one.
- It stops working at the end of the day after the event's last function.
- Opening it stores a pass in an HttpOnly cookie limited to that door page and removes the key from the address.
- On first use it asks "Who is at the door?" so each arrival shows who recorded it.
- All door reads and writes go through one function, `requireDoorAccess(eventId)` in `src/server/access.ts`, next to
  `requireEventAccess`. It is the only exception to "members only" and gives exactly the data below. Requests are rate limited.

**The door screen gets:** the functions, household names, side, guest names, replies, seats allowed, table names, arrivals
and door codes. **It never gets:** phone numbers, email, notes, tags, answers, personal links or gifts.

### 2. Checking in

```
 Reception            142 of 230 arrived   ● Saved
 [ Search a name...                 ] [ Scan ]
 ------------------------------------------------
 Perera family                   Bride · Table 4
   [x] Nimal    [x] Kumari    [ ] Sanduni
   Extra people  - 0 +
                              [ Everyone's here ]
 ------------------------------------------------
 [ + Someone not on the list ]
```

- Pick the function once; it defaults to the one closest to now.
- Search matches household and guest names, from the first two letters. "Everyone's here" ticks those who said they are coming.
- People who declined or never replied are shown with a plain label and can still be checked in.
- More people than expected: "Extra people" is a number on the household for that function (`HouseholdFunction.extraArrived`).
- "Someone not on the list" adds a household marked `addedAtDoor`. It never counts towards the plan limit and is left
  out of Share, reminders and reply totals.
- Every action can be undone. Ticking someone twice, or on two phones, is harmless.
- In English, Sinhala and Tamil, with a language switch. Large buttons, readable in sunlight.

### 3. When the signal drops

- The list is saved on the phone when the door page opens. Each tick is saved on the phone first, then sent.
- The page shows "Saved", or "No signal: 6 waiting to send". It sends them when the signal returns.
- Reopening the page without signal works too (a service worker limited to `/door/`; no other page is affected).
- Several phones share arrivals about every 10 seconds while online. Offline phones can't see each other until then.
- Each action has its own id, so sending it again never counts it twice.
- The saved list is removed from the phone when the link expires or is turned off, the next time the page has signal.

### 4. The guest's door code

- After replying "attending", the guest page shows a QR code: "Show this at the door". No app, and a screenshot works.
- The code is not the personal link. It is derived from the household's token, so a photo of it can't open or change a
  reply, and making a new link cancels the old code.
- Drawn on the server, so guest pages stay light. Scanning works offline: the door phone matches codes from its saved list.
- The scanner library loads only on the door page. A name search always works without the camera.

### 5. Arrivals for the hosts

On the Event day tab, for each function: arrived, expected, not here yet; by side and by table; the latest arrivals;
who is still missing; an Excel download. It refreshes itself like the RSVPs tab. A co-host can also open the door screen from here.

### 6. The gift book

```
 Gift book          Private to the hosts
 Who  [ Perera fam...  ]   Rs [ 10,000 ]   Note [      ]   [ Add ]
 ------------------------------------------------
 Perera family     Rs 10,000                 [ Say thank you ]
 Aunty Malini      Dinner set                Thanked
 ------------------------------------------------
 Total Rs 486,500 · 94 gifts · 61 still to thank
```

- Made for opening envelopes at home, not for the door. Type a name, an amount, Enter, next.
- The name suggests households but accepts anyone. A gift is money (LKR by default, other currencies totalled separately) or an item.
- **Say thank you** opens WhatsApp with a message in the household's language and marks it thanked. The message never mentions the gift or the amount.
- Search, filter "still to thank", totals by side, Excel download.
- Owner and co-hosts only. Door links and helpers get "not found". Not offered for company events.

## Changes to the database

- `Event.doorVersion`; `HouseholdFunction.extraArrived`; `Household.addedAtDoor`; `CheckIn.doorName` (who recorded it, without an account).
- New `Gift`: event, household (optional), giver's name, money or item, amount and currency, note, who recorded it, thanked at. Deleted with the event.

All are additions, so going back to the previous version of the app stays safe.

## Order of work

Each step is useful on its own and can go live alone.

1. Door link, check-in by name, arrivals for the hosts.
2. Working without signal.
3. Door codes and scanning.
4. Gift book. It doesn't depend on the other three.

## How we'll know it works

- Unit tests: expired, changed and turned-off door links; what the door data leaves out; sending the same action twice; two
  phones; undo; plan limit ignored at the door; old door code after a new link; gift totals; who can open the gift book.
- Browser tests: a helper with no account checks a family in; the connection is cut, five people are ticked, the page is
  reloaded, the connection returns and all five are there once; a helper can't reach gifts.
- By hand on a real iPhone and a cheap Android: scanning in a dim hall, and a list of 400 households.

## Decisions for the owner

1. **Door helpers without accounts.** Proposed: yes, by private link.
2. **Who sees the gift book.** Proposed: the owner and all co-hosts. If the bride's and groom's families keep separate
   gift records, each side should see only its own; that has to be decided before step 4.
3. **Price.** Proposed: included in every plan, as with every other feature.

## Left to the builder

The QR reading library, how the saved list is stored on the phone, the exact refresh timing, and wording (Sinhala and
Tamil need a native speaker's check).
