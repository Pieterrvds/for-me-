import {
  addDays,
  dayKey,
  eventsOn,
  formatDayLong,
  formatDayShort,
  formatPct,
  formatTime,
  weatherLabel,
} from './format';
import {dayTargets, intakeVerdict, isProfileComplete, sumMeals} from './nutrition';
import {trainingSessions} from './training';
import type {
  AgendaData,
  HealthData,
  MarketData,
  NewsData,
  PushMessage,
  TasksData,
  TrainingSession,
  Weather,
} from './types';

// What Daybook says, and when. Every rule is a window on the clock plus an
// id that is stable for the occasion: the scheduler may call every quarter
// of an hour, late, or twice, and each message still goes out once.
// Nothing here sends anything; notify.ts does that.

export interface NotifyContext {
  /** ISO instant of this check. */
  now: string;
  agenda: AgendaData;
  tasks: TasksData;
  /** Profile, and meals of today and the three days before. */
  health: HealthData;
  news: NewsData;
  market: MarketData;
  weather: Weather | null;
  /** Ids already sent, to cap how much one day may say. */
  sentIds: string[];
}

const QUIET_FROM = 23 * 60;
const QUIET_UNTIL = 6 * 60 + 30;
/** A reminder goes out when an event starts within this many minutes. */
const EVENT_LEAD = 45;
/** Daily closes that moved at least this much are worth a message. */
const MOVE_PCT = 3;
const NEWS_PER_DAY = 3;
const NEWS_FRESH_MS = 3 * 60 * 60_000;

const minutesOfDay = (iso: string) => {
  const [hour, minute] = formatTime(iso).split(':').map(Number);
  return hour * 60 + minute;
};
const minutesUntil = (iso: string, now: string) =>
  Math.round((new Date(iso).getTime() - new Date(now).getTime()) / 60_000);
const clockBefore = (iso: string, minutes: number) =>
  formatTime(new Date(new Date(iso).getTime() - minutes * 60_000).toISOString());
const within = (value: number, from: number, to: number) => value >= from && value <= to;
const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`;
const grouped = (value: number) => value.toLocaleString('en-GB');

function morningBrief(ctx: NotifyContext, today: string, sessions: TrainingSession[]): PushMessage | null {
  const parts: string[] = [];
  const events = eventsOn(ctx.agenda.events, today);
  const timed = events.filter(event => !event.isAllDay).sort((a, b) => a.start.localeCompare(b.start));
  if (events.length > 0) {
    parts.push(
      timed.length > 0
        ? `${plural(events.length, 'event')}, first at ${formatTime(timed[0].start)}`
        : plural(events.length, 'event'),
    );
  }
  for (const session of sessions) {
    parts.push(`${session.title} ${formatTime(session.start)}`);
  }
  const due = ctx.tasks.tasks.filter(task => !task.isDone && task.due && task.due <= today);
  if (due.length > 0) parts.push(`${plural(due.length, 'task')} due`);
  if (ctx.weather) {
    const rain = Math.max(0, ...ctx.weather.hours.slice(0, 12).map(hour => hour.rainChance));
    parts.push(
      `${Math.round(ctx.weather.current.temperature)}°, ${weatherLabel(ctx.weather.current.code).toLowerCase()}, rain ${rain}%`,
    );
  }
  if (parts.length === 0) return null;
  return {
    id: `brief:${today}`,
    kind: 'agenda',
    title: formatDayLong(today),
    body: parts.join(' · '),
    url: '/',
  };
}

function eventReminders(ctx: NotifyContext, sessions: TrainingSession[]): PushMessage[] {
  const sessionIds = new Set(sessions.map(session => session.id));
  return ctx.agenda.events
    .filter(event => !event.isAllDay)
    .map(event => ({event, lead: minutesUntil(event.start, ctx.now)}))
    .filter(({lead}) => lead > 0 && lead <= EVENT_LEAD)
    .map(({event, lead}) => {
      const isTraining = sessionIds.has(event.id);
      return {
        id: `event:${event.id}:${event.start}`,
        kind: isTraining ? ('training' as const) : ('agenda' as const),
        title: `${event.title} at ${formatTime(event.start)}`,
        body: [`In ${lead} minutes`, event.location].filter(Boolean).join(' · '),
        url: isTraining ? '/training' : '/agenda',
      };
    });
}

/** The same timing the Training page advises, said at the moment it matters. */
function fuelReminders(ctx: NotifyContext, sessions: TrainingSession[]): PushMessage[] {
  const messages: PushMessage[] = [];
  for (const session of sessions) {
    const lead = minutesUntil(session.start, ctx.now);
    const startHour = Number(formatTime(session.start).slice(0, 2));
    if (startHour >= 20) {
      // Three hours ahead is the advice, unless an earlier session is still
      // running by then: in that case the meal comes straight after it.
      const earlier = sessions.find(
        other =>
          other.id !== session.id &&
          other.start < session.start &&
          minutesUntil(session.start, other.end) < 180 + 45,
      );
      if (earlier && within(minutesUntil(ctx.now, earlier.end), 0, 45)) {
        messages.push({
          id: `meal-before:${session.id}:${session.start}`,
          kind: 'training',
          title: `Eat now, before ${session.title}`,
          body: `It starts at ${formatTime(session.start)}, so dinner cannot wait after ${earlier.title}. A normal plate now, protein again before bed`,
          url: '/training',
        });
      } else if (!earlier && within(lead, 180, 240)) {
        messages.push({
          id: `meal-before:${session.id}:${session.start}`,
          kind: 'training',
          title: `Main meal by ${clockBefore(session.start, 180)}`,
          body: `${session.title} starts at ${formatTime(session.start)}. Eat now and it has settled by then; protein afterwards, before bed`,
          url: '/training',
        });
      }
    } else if (startHour >= 16 && within(lead, 50, 95)) {
      messages.push({
        id: `snack-before:${session.id}:${session.start}`,
        kind: 'training',
        title: `Snack before ${session.title}`,
        body: `It starts at ${formatTime(session.start)}. Something with carbohydrate now: a banana, or bread with jam`,
        url: '/training',
      });
    }
  }
  return messages;
}

function mealCheckIns(
  ctx: NotifyContext,
  today: string,
  minutes: number,
  sessions: TrainingSession[],
): PushMessage[] {
  const {health} = ctx;
  if (health.state !== 'ready' || !isProfileComplete(health.profile)) return [];
  // Only someone who keeps the diary is asked about it: a meal in the last
  // few days. Stop logging and the questions stop on their own.
  const recentDays = [0, 1, 2, 3].map(back => addDays(today, -back));
  if (!recentDays.some(day => (health.meals[day] ?? []).length > 0)) return [];

  const meals = health.meals[today] ?? [];
  const intake = sumMeals(meals);
  const targets = dayTargets(health.profile, sessions, Number(today.slice(0, 4)));
  const messages: PushMessage[] = [];

  const hasLunch = meals.some(meal => minutesOfDay(meal.at) >= 11 * 60);
  if (within(minutes, 13 * 60 + 30, 15 * 60) && !hasLunch) {
    messages.push({
      id: `lunch:${today}`,
      kind: 'meals',
      title: 'Lunch is not logged yet',
      body: `Photograph the plate or add it by hand. ${grouped(Math.max(0, targets.kcal - intake.kcal))} kcal and ${Math.max(0, targets.protein - intake.protein)} g protein are still open today`,
      url: '/food',
    });
  }
  if (within(minutes, 20 * 60 + 30, 22 * 60 + 30)) {
    const proteinLeft = targets.protein - intake.protein;
    messages.push({
      id: `evening:${today}`,
      kind: 'meals',
      title:
        meals.length === 0
          ? 'Nothing logged today'
          : `Today: ${grouped(intake.kcal)} of ${grouped(targets.kcal)} kcal, ${intake.protein} of ${targets.protein} g protein`,
      body:
        meals.length === 0
          ? 'Add what you ate, even roughly, so the week stays readable'
          : proteinLeft > 20 && within(targets.kcal - intake.kcal, 100, 600)
            ? `${intakeVerdict(intake, targets, Math.floor(minutes / 60))}. Skyr, quark or eggs close ${Math.min(proteinLeft, 30)} g of protein`
            : intakeVerdict(intake, targets, Math.floor(minutes / 60)),
      url: '/food',
    });
  }
  return messages;
}

function taskNudge(ctx: NotifyContext, today: string, minutes: number): PushMessage | null {
  if (!within(minutes, 17 * 60 + 30, 20 * 60)) return null;
  const due = ctx.tasks.tasks.filter(task => !task.isDone && task.due && task.due <= today);
  if (due.length === 0) return null;
  return {
    id: `tasks:${today}`,
    kind: 'tasks',
    title: `${plural(due.length, 'task')} still open today`,
    body: due
      .slice(0, 3)
      .map(task => task.title)
      .join(' · '),
    url: '/tasks',
  };
}

function watchlistNews(ctx: NotifyContext, today: string): PushMessage | null {
  // The log keeps the day a headline went out after its id's prefix.
  const sentToday = ctx.sentIds.filter(id => id.startsWith(`news:${today}:`)).length;
  if (sentToday >= NEWS_PER_DAY) return null;
  const sentUrls = new Set(
    ctx.sentIds.filter(id => id.startsWith('news:')).map(id => id.slice('news:'.length + 11)),
  );
  const cutoff = new Date(ctx.now).getTime() - NEWS_FRESH_MS;
  const fresh = ctx.news.items
    .filter(item => item.topic === 'watchlist' && item.symbols.length > 0)
    .filter(item => new Date(item.publishedAt).getTime() >= cutoff && !sentUrls.has(item.url))
    .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt))[0];
  if (!fresh) return null;
  return {
    id: `news:${today}:${fresh.url}`,
    kind: 'news',
    title: `${fresh.symbols.join(', ')} · ${fresh.source}`,
    body: fresh.title,
    url: fresh.url,
  };
}

function marketMoves(ctx: NotifyContext, today: string): PushMessage | null {
  const movers = ctx.market.quotes
    // A saved copy is not news; only closes that came from the source count.
    .filter(quote => quote.isLive && quote.asOf >= addDays(today, -3))
    .filter(quote => Math.abs(quote.changePct) >= MOVE_PCT)
    .sort((a, b) => Math.abs(b.changePct) - Math.abs(a.changePct));
  if (movers.length === 0) return null;
  const asOf = movers[0].asOf;
  return {
    id: `moves:${asOf}:${movers.map(quote => quote.symbol).join('+')}`,
    kind: 'markets',
    title: movers.map(quote => `${quote.symbol} ${formatPct(quote.changePct)}`).join(', '),
    body: `Closes of ${formatDayShort(asOf)}`,
    url: '/markets',
  };
}

/** Every message the moment calls for, before preferences and the sent log. */
export function dueMessages(ctx: NotifyContext): PushMessage[] {
  const today = dayKey(ctx.now);
  const minutes = minutesOfDay(ctx.now);
  const sessions = trainingSessions(ctx.agenda.events).filter(
    session => dayKey(session.start) === today,
  );
  const reminders = eventReminders(ctx, sessions);
  // At night only something about to start may speak.
  if (minutes >= QUIET_FROM || minutes < QUIET_UNTIL) return reminders;

  const messages: (PushMessage | null)[] = [
    within(minutes, QUIET_UNTIL, 10 * 60) ? morningBrief(ctx, today, sessions) : null,
    ...reminders,
    ...fuelReminders(ctx, sessions),
    ...mealCheckIns(ctx, today, minutes, sessions),
    taskNudge(ctx, today, minutes),
    minutes >= 7 * 60 && minutes < 22 * 60 ? watchlistNews(ctx, today) : null,
    marketMoves(ctx, today),
  ];
  return messages.filter((message): message is PushMessage => message !== null);
}
