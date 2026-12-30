# Lotus & Lamp

Digital invitations for Sri Lankan occasions: hosts design a card, share one link, collect RSVPs and manage the
guest list and seating. Next.js 16 (App Router), MySQL 8 with Prisma, Tailwind, next-intl (English, Sinhala, Tamil).

## Run it locally

Needs Node and a local MySQL 8 on port 3306.

```bash
npm install
npm run setup   # creates .env.local, migrates and seeds the database
npm run dev     # http://localhost:3000
```

`PROTOTYPE_MODE=true` (the default in `.env.example`) runs the app without any outside service.

## Checks

```bash
npm run lint
npm run typecheck
npm test        # unit tests (Vitest)
npm run e2e     # browser tests (Playwright), against the dev server
```

## Where things are

- `src/app/(marketing)`: the public site
- `src/app/(app)/dashboard`: the host area and the platform admin
- `src/app/e/[slug]`: the invitation page guests open
- `src/server`: database, auth, messaging, payments
- `prisma`: schema, migrations, seed and templates
- `assets-src/guest`: source photographs for guest pages (`npm run guest-media` converts them)

`CLAUDE.md` holds the project's rules and conventions; `CHANGELOG.md` records what changed.
