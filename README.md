# Daybook

A personal start page for the day: agenda, inbox, a watchlist with charts, and tech news, with the weather and a few dates ahead. One person, one screen, read-only.

| Page | What it shows | Source |
| --- | --- | --- |
| Today | Weather for the next 12 hours, today's and tomorrow's agenda, unread mail, the watchlist chart, six headlines | all of the below |
| Agenda | Seven days of events, each day with its forecast | Google Calendar |
| Mail | The last week of the inbox, unread first | Gmail |
| Markets | Price chart per ticker, 5-day, 1-month and 3-month change, earnings dates, SpaceX launches, euro to dollar | Alpha Vantage, Launch Library 2, ECB via Frankfurter |
| News | Tech front pages plus stories about each ticker | RSS feeds, Google News RSS |
| Settings | Which sources are live, which run on a saved copy, and what is still to connect | |

The watchlist is NVDA, TTWO, SPCX, SMH and SOXX. Change it in `src/lib/config.ts`.

## Run it

```bash
npm install
```

```bash
cp .env.example .env.local
```

```bash
npm run dev
```

Open http://localhost:3000. With an empty `.env.local` the app still runs: markets and news fall back to the copy saved in `src/data`, and every block says so ("saved copy"). Nothing is invented; a source that cannot be reached is labelled, never faked.

## Connect the sources

Every setting is an environment variable. `.env.example` lists them all.

### 1. Market data

Get a free key at https://www.alphavantage.co/support/#api-key and set `ALPHAVANTAGE_API_KEY`.

The free key allows 25 requests a day. Daybook asks for daily closes twice a day per ticker and earnings dates once a day per stock, about 13 requests, and keeps the answers in the server cache in between. Free daily closes are not adjusted for splits, so the app looks up the split history when it sees a jump that only a split explains (SOXX split 3 for 1 on 5 November 2026) and restates the older prices.

Prices are end-of-day closes. Intraday quotes and Alpha Vantage's own news feed need a paid key.

### 2. Google Calendar and Gmail

Both are read-only: the app asks for `calendar.readonly` and `gmail.readonly` and cannot change an event or send, move or delete a message.

1. In the Google Cloud console, create a project and enable the **Google Calendar API** and the **Gmail API**.
2. Set up the OAuth consent screen (user type External) and add your own address as a test user.
3. Create an OAuth client of type **Desktop app**. Put its ID and secret in `.env.local` as `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`.
4. On your own computer, run:

   ```bash
   npm run google:auth
   ```

   It opens Google's consent page, then prints a line starting with `GOOGLE_REFRESH_TOKEN=`. Add that line to `.env.local`.

While the consent screen is in **Testing**, Google ends the refresh token after 7 days. Set the publishing status to **In production** to make it last. Google then shows an "unverified app" warning when you sign in; for an app only you use, that is expected.

If your work mail runs on Microsoft 365 and not on Gmail, the Mail page needs a Microsoft Graph reader in `src/lib` next to `google.ts`. That is not built yet.

### 3. Password

Set `APP_PASSWORD` to a long passphrase. Every page then asks for it once and remembers the browser for 30 days.

A deployed Daybook without `APP_PASSWORD` shows no calendar and no mail, whatever else is set. This is deliberate: the address of a deployment is public.

### 4. Your place

Set `WEATHER_LAT`, `WEATHER_LON` and `WEATHER_PLACE`. The default is Brussels.

## Put it online

The app is a standard Next.js server. Any host that runs Next.js works; Vercel needs no configuration. Import the repository, add the variables from `.env.example` in the project's environment settings, and deploy.

This repository is public, so:

- keys, tokens and the password live only in `.env.local` and in the host's settings, never in a commit (`.env*` is git-ignored);
- `data/private/` is git-ignored. In development the app reads `data/private/calendar.json` and `data/private/mail.json` if they exist, so you can see the pages with your own data before Google is connected. Production never reads them.

## How it is built

- **Next.js 16** (App Router). Each page is a server component that loads its data and hands it to a client view. Pages render per request; the slow sources are cached one by one (`unstable_cache`) for 15 minutes (news) up to 24 hours (earnings dates).
- **Astryx** (`@astryxdesign/core` with the neutral theme) for every piece of interface: shell, navigation, lists, tables, controls, light and dark mode. Agent conventions are in `AGENTS.md`; `npx astryx doctor` checks the set-up.
- **Recharts** for the two charts, coloured from Astryx tokens.
- **Hairline** (`@lucasmarkes/hairline`) for the line figures on the "not connected" screens.
- `src/proxy.ts` is the password gate (Next 16's name for middleware).

```
src/app/(app)/     pages: today, agenda, mail, markets, news, settings
src/app/login/     password form
src/components/    shell, lists, charts
src/lib/           one file per source: market, news, google, extras; plus config and formatting
src/data/          saved copies shown when a source cannot be reached
scripts/           google-auth.mjs
```

Checks:

```bash
npm run lint
```

```bash
npm run typecheck
```

```bash
npm run build
```

## Design tools

The interface was built with Astryx components and then reviewed with two agent skills, both installed under `.claude/skills`:

- **Hallmark** (nutlope/hallmark): its `sloplint` was run against the source and the rendered pages as a lint.
- **Unslop** by [@heydamir](https://github.com/heydamir/unslop) (CC BY 4.0): its nine passes (spacing, colour, icons, copy, type, layout, details, visuals, motion) were used as the review checklist.

`hairline-create` is installed too, for drawing a new Hairline figure when one is wanted.

## Not financial advice

Daybook shows prices and news. It does not recommend anything.
