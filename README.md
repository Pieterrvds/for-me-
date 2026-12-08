# Daybook

A personal start page for the day: agenda, tasks, inbox, a training week with what to eat around it, a food diary that reads photos, a watchlist with charts, and tech news. It can also speak up: notifications for events, meals, tasks, headlines and market moves. One person, one screen.

| Page | What it shows | Source |
| --- | --- | --- |
| Today | Weather for the next 12 hours, today's and tomorrow's agenda, tasks that are due, today's training and intake, unread mail, the watchlist chart, six headlines | all of the below |
| Agenda | Seven days of events from every calendar you have ticked, each day with its forecast | Google Calendar |
| Tasks | A checklist: type and press Enter to add, tick to finish. Two-way with Google Tasks | Google Tasks |
| Mail | The last week of the inbox, unread first | Gmail |
| Training | The week's sessions with what each is for, what to watch given the days around it, when to eat, and the day's energy and protein target | Google Calendar, your numbers |
| Food | Meals of the day against the target, the last seven days, and a photo or a few numbers to add a meal | your entries, Claude for photos |
| Markets | Price chart per ticker, 5-day, 1-month and 3-month change, earnings dates, SpaceX launches, euro to dollar | Alpha Vantage, Launch Library 2, ECB via Frankfurter |
| News | Tech front pages plus stories about each ticker | RSS feeds, Google News RSS |
| Settings | Which sources are live, which run on a saved copy, what is still to connect, and notifications per device | |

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

### 2. Google Calendar, Gmail and Tasks

Calendar and mail are read-only: the app asks for `calendar.readonly` and `gmail.readonly` and cannot change an event or send, move or delete a message. Tasks is the one thing it may write (`tasks`), which is what makes the checklist two-way.

1. In the Google Cloud console, create a project and enable the **Google Calendar API**, the **Gmail API** and the **Google Tasks API**.
2. Set up the OAuth consent screen (user type External) and add your own address as a test user.
3. Create an OAuth client of type **Desktop app**. Put its ID and secret in `.env.local` as `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`.
4. On your own computer, run:

   ```bash
   npm run google:auth
   ```

   It opens Google's consent page, then prints a line starting with `GOOGLE_REFRESH_TOKEN=`. Add that line to `.env.local`.

While the consent screen is in **Testing**, Google ends the refresh token after 7 days. Set the publishing status to **In production** to make it last. Google then shows an "unverified app" warning when you sign in; for an app only you use, that is expected.

The agenda reads every calendar that is ticked in Google Calendar, not only the main one.

**Tasks.** The checklist keeps no copy of its own: it reads and writes Google Tasks directly. A task added or ticked in Daybook is in Google Calendar and the Tasks app at once, and one changed there shows here on the next page load. Without Google, tasks live in Daybook's data store, and move to your first Google list the first time Google answers. A refresh token made before tasks existed lacks the permission: run `npm run google:auth` again and replace `GOOGLE_REFRESH_TOKEN`. Until then the Tasks page says so and keeps working locally.

If your work mail runs on Microsoft 365 and not on Gmail, the Mail page needs a Microsoft Graph reader in `src/lib` next to `google.ts`. That is not built yet.

### 3. Password

Set `APP_PASSWORD` to a long passphrase. Every page then asks for it once and remembers the browser for 30 days.

A deployed Daybook without `APP_PASSWORD` shows no calendar, mail, tasks or food diary, and sends no notifications, whatever else is set. This is deliberate: the address of a deployment is public.

### 4. Your place

Set `WEATHER_LAT`, `WEATHER_LON` and `WEATHER_PLACE`. The default is Brussels.

### 5. A place to keep your numbers

Profile, meals, notification devices and (without Google) tasks need to be kept between visits. Create a free Redis database at https://console.upstash.com and set `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN`. On Vercel, the Upstash integration sets `KV_REST_API_URL` and `KV_REST_API_TOKEN`, which work as well.

On your own machine nothing is needed: the app writes `data/private/store.json`, which is git-ignored. On a server of your own with a disk, set `DAYBOOK_DATA_DIR` to use a file there.

### 6. Training and food

The Training page finds your sessions in the calendar: everything in a calendar whose name contains sport, crossfit, fitness or training, plus events whose title names a sport (the word lists, Dutch and English, are in `src/lib/training.ts`). When a session is titled after a place, a pool or a club, tell Daybook what it is with `NEXT_PUBLIC_SPORT_WORDS`, for example `citypool:swimming,irongym:strength`; that keeps where you train out of the repository. It never moves or adds a session. It says what each one is for, flags a heavy day before gymnastics or climbing, and tells you when to eat around a late start.

Enter weight, height, year of birth, sex, a normal day and a goal on that page. The targets are estimates from published formulas, shown with their method:

- resting energy: Mifflin-St Jeor;
- daily life: times 1.3 (seated), 1.45 (desk and on site) or 1.6 (on your feet);
- training: MET values from the Compendium of Physical Activities for each session of that day;
- goal: 15% under to lose fat, never below the resting need; 8% over to build muscle;
- protein: 1.6 to 2.0 g per kg, inside the 1.4 to 2.0 the International Society of Sports Nutrition advises; fat 30% of energy; carbohydrate the rest.

They are a starting point to check against the scale over two to three weeks, not medical advice.

**Meal photos.** Set `ANTHROPIC_API_KEY` (https://console.anthropic.com) and the Food page takes a photo. The browser shrinks it, Claude reads it once and returns the items it sees with grams, energy, protein, carbohydrate and fat, a confidence, and what it could not see (oil, sauces). You correct the numbers and save; only the numbers are kept, never the photo. Any estimate from a photo is rough, 20% off is normal, which is why it is always shown for checking first. Without the key, meals are typed in.

### 7. Notifications

Daybook can push messages to your phone and computer with the app closed:

| Kind | When |
| --- | --- |
| Agenda | a brief of the day between 06:30 and 10:00; a reminder up to 45 minutes before each event |
| Tasks | around 18:00, when something due today is still open |
| Training | before each session; a snack reminder ahead of a late-afternoon one; when to eat ahead of a session at 20:00 or later |
| Meals | lunch not logged by 13:30; the day against its target at 20:30. Only while you keep the diary: three days without a meal and it goes quiet |
| Watchlist news | a fresh headline about one of your tickers, three a day at most |
| Market moves | a ticker that closed 3% or more up or down |

Nothing but an imminent event is sent between 23:00 and 06:30. Each kind has its own switch in Settings.

1. Make the keys and set the lines it prints, in `.env.local` and on your host:

   ```bash
   npm run push:keys
   ```

2. Open Settings on each device and choose **Turn on for this device**, then **Send a test**. On an iPhone or iPad, first add Daybook to the Home Screen (Share, then Add to Home Screen) and open it from there: Safari only allows notifications for an installed web app.
3. Let a scheduler call the deployment every quarter of an hour:

   ```bash
   curl -H "Authorization: Bearer $CRON_SECRET" https://your-daybook.example/api/cron/notify
   ```

   `.github/workflows/notify.yml` does this from GitHub Actions once the repository secrets `DAYBOOK_URL` and `CRON_SECRET` exist. GitHub runs schedules several minutes late at busy times and pauses them after 60 days without a commit; any cron service pointed at the same address is more punctual. Vercel's own cron runs once a day on the free plan, which is too coarse for reminders.

Add `?dry=1` to see what would be sent right now without sending it. The rules are in `src/lib/notify-rules.ts`.

## Put it online

The app is a standard Next.js server. Any host that runs Next.js works; Vercel needs no configuration. Import the repository, add the variables from `.env.example` in the project's environment settings, and deploy.

This repository is public, so:

- keys, tokens and the password live only in `.env.local` and in the host's settings, never in a commit (`.env*` is git-ignored);
- `data/private/` is git-ignored. In development the app reads `data/private/calendar.json` and `data/private/mail.json` if they exist, so you can see the pages with your own data before Google is connected. Production never reads them;
- weight, meals and tasks are personal data too. They are only ever in the data store, and a deployment without `APP_PASSWORD` neither shows nor saves them.

## How it is built

- **Next.js 16** (App Router). Each page is a server component that loads its data and hands it to a client view. Pages render per request; the slow sources are cached one by one (`unstable_cache`) for 15 minutes (news) up to 24 hours (earnings dates).
- **Astryx** (`@astryxdesign/core` with the neutral theme) for every piece of interface: shell, navigation, lists, tables, controls, light and dark mode. Agent conventions are in `AGENTS.md`; `npx astryx doctor` checks the set-up.
- **Recharts** for the two charts, coloured from Astryx tokens.
- **Hairline** (`@lucasmarkes/hairline`) for the line figures on the "not connected" screens.
- `src/proxy.ts` is the password gate (Next 16's name for middleware).
- **Claude** through the official `@anthropic-ai/sdk` for meal photos, with a typed, validated answer (`src/lib/vision.ts`). Training advice and targets are plain rules, not a model: the same week always gets the same advice, and the page can say where each number comes from.
- **Web Push** (`web-push`, VAPID) for notifications; `public/sw.js` shows them. It caches nothing.

```
src/app/(app)/     pages: today, agenda, tasks, mail, training, food, markets, news, settings
src/app/api/cron/  the scheduler's route for notifications
src/app/login/     password form
src/components/    shell, lists, charts, checklist, meal entry
src/lib/           one file per source: market, news, google, tasks, extras;
                   training, nutrition, vision, store, push, notify-rules; config and formatting
src/data/          saved copies shown when a source cannot be reached
scripts/           google-auth.mjs, push-keys.mjs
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

## Not financial or medical advice

Daybook shows prices and news and does not recommend anything. Its training notes and nutrition targets are general estimates for a healthy adult; with a medical condition, an injury or a history of disordered eating, ask a doctor or dietitian instead.
