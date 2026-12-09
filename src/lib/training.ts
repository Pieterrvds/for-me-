import type {AgendaEvent, Sport, TrainingSession} from './types';
import {addDays, dayKey, formatTime} from './format';

// Everything here is plain arithmetic and fixed rules, so the same code
// runs on the server (notifications) and in the browser (the pages).

/** Calendars whose every timed event counts as training. */
const SPORT_CALENDAR = /sport|crossfit|fitness|training/i;

const SPORTS: Sport[] = [
  'strength',
  'gymnastics',
  'swimming',
  'climbing',
  'crossfit',
  'running',
  'cycling',
  'racket',
  'team',
  'mobility',
  'other',
];

export type SportWords = [Sport, RegExp][];

/**
 * Your own names for a session: the pool or the club an event is titled
 * after, as "word:sport" pairs separated by commas. They come from the
 * environment (see google.ts), so that where you train stays out of the
 * repository, and they are applied on the server, so that they stay out of
 * the code a browser downloads as well.
 */
export function parseSportWords(raw: string): SportWords {
  return raw
    .split(',')
    .map(pair => pair.split(':').map(part => part.trim().toLowerCase()))
    .filter(
      (pair): pair is [string, Sport] =>
        pair.length === 2 && pair[0].length > 1 && SPORTS.includes(pair[1] as Sport),
    )
    .map(([word, sport]) => [
      sport,
      new RegExp(word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'),
    ]);
}

// Dutch and English names, most specific first.
const SPORT_WORDS: SportWords = [
  ['crossfit', /crossfit|\bwod\b|hiit|bootcamp/i],
  ['gymnastics', /turn|gymnast|calisthenics/i],
  ['swimming', /zwem|swim|zwembad/i],
  ['climbing', /klim|boulder|climb/i],
  ['strength', /fitness|\bgym\b|kracht|basic.?fit|weights/i],
  ['running', /\b(lopen|loopje|looptraining|run|running|jog|joggen)\b/i],
  ['cycling', /fiets|cycling|\bbike\b|\bmtb\b|spinning/i],
  ['racket', /padel|tennis|squash|badminton/i],
  ['team', /voetbal|football|basket|volley|hockey/i],
  ['mobility', /yoga|pilates|stretch|mobility/i],
];

export const SPORT_LABEL: Record<Sport, string> = {
  strength: 'Strength',
  gymnastics: 'Gymnastics',
  swimming: 'Swimming',
  climbing: 'Climbing',
  crossfit: 'CrossFit',
  running: 'Running',
  cycling: 'Cycling',
  racket: 'Racket sport',
  team: 'Team sport',
  mobility: 'Mobility',
  other: 'Training',
};

/**
 * Energy cost per sport. `met` is the metabolic equivalent from the
 * Compendium of Physical Activities (1 MET is rest, about 1 kcal per kg
 * per hour). `share` is the part of the booked time spent moving: a
 * 90-minute gym slot holds changing, queueing and rest between sets.
 */
const LOAD: Record<Sport, {met: number; share: number}> = {
  strength: {met: 5.0, share: 0.6},
  gymnastics: {met: 3.8, share: 0.6},
  swimming: {met: 5.8, share: 0.6},
  climbing: {met: 5.8, share: 0.5},
  crossfit: {met: 8.0, share: 0.6},
  running: {met: 9.0, share: 0.9},
  cycling: {met: 7.0, share: 0.9},
  racket: {met: 6.5, share: 0.7},
  team: {met: 7.0, share: 0.7},
  mobility: {met: 2.5, share: 0.9},
  other: {met: 4.5, share: 0.6},
};

const ENDURANCE: Sport[] = ['swimming', 'running', 'cycling', 'crossfit', 'team', 'racket'];
const STRENGTH: Sport[] = ['strength', 'gymnastics', 'climbing', 'crossfit'];
/** Sports that lean on shoulders and grip. */
const UPPER_PULL: Sport[] = ['gymnastics', 'climbing'];

/**
 * Which sport an event is, or null when it is not training. An event the
 * server already labelled keeps its label; your own words go before the
 * general ones.
 */
export function sportOf(event: AgendaEvent, own: SportWords = []): Sport | null {
  if (event.sport) return event.sport;
  const text = `${event.title} ${event.location ?? ''}`;
  const match = [...own, ...SPORT_WORDS].find(([, words]) => words.test(text));
  if (match) return match[0];
  return event.calendar && SPORT_CALENDAR.test(event.calendar) ? 'other' : null;
}

/** The timed events that are training, oldest first. */
export function trainingSessions(events: AgendaEvent[]): TrainingSession[] {
  const sessions: TrainingSession[] = [];
  for (const event of events) {
    if (event.isAllDay) continue;
    const sport = sportOf(event);
    if (!sport) continue;
    const minutes = Math.round(
      (new Date(event.end).getTime() - new Date(event.start).getTime()) / 60_000,
    );
    if (minutes <= 0 || minutes > 8 * 60) continue;
    sessions.push({
      id: event.id,
      title: event.title,
      sport,
      start: event.start,
      end: event.end,
      minutes,
      location: event.location,
    });
  }
  return sessions.sort((a, b) => a.start.localeCompare(b.start));
}

/** Energy a session costs above resting, in kcal, for a body weight. */
export function sessionKcal(session: TrainingSession, weightKg: number): number {
  const {met, share} = LOAD[session.sport];
  return Math.round((met - 1) * weightKg * (session.minutes / 60) * share);
}

/** Monday of the week a day falls in, as a day key. */
export function weekStart(key: string): string {
  const weekday = new Date(`${key}T12:00:00Z`).getUTCDay(); // 0 is Sunday
  return addDays(key, -((weekday + 6) % 7));
}

const FOCUS: Record<Sport, string> = {
  strength:
    'Full body, legs and back first: squat or leg press, a hip hinge, a row, a press, then core. Three sets of 6 to 10, stopping two reps short of failure',
  gymnastics:
    'Ten minutes on wrists and shoulders before the first element. Skills while you are fresh, strength elements at the end',
  swimming:
    'The endurance session of the week. Most of it at a pace where breathing every three strokes feels steady, plus four to six short fast lengths',
  climbing:
    'Fifteen minutes on easy routes first. Finish with push-ups and shoulder external rotations to balance all the pulling',
  crossfit:
    'A hard day. Scale the load so your form still holds in the last round',
  running: 'Easy pace, able to talk in full sentences, unless a plan says otherwise',
  cycling: 'Steady effort. Eat something on rides over 90 minutes',
  racket: 'Warm up ankles and shoulders; the first sprints of a match are where strains happen',
  team: 'Warm up with a few accelerations before play starts',
  mobility: 'Slow and unforced. This counts as recovery, not as load',
  other: 'Warm up for ten minutes and keep the first half easier than the second',
};

function clock(iso: string, minutesBefore: number): string {
  return formatTime(new Date(new Date(iso).getTime() - minutesBefore * 60_000).toISOString());
}

/** When to eat around a session, from its start time and length. */
function fuelNote(session: TrainingSession): string {
  const hour = Number(formatTime(session.start).slice(0, 2));
  if (hour >= 20) {
    return `Late start: main meal by ${clock(session.start, 180)}, then 20 to 30 g of protein afterwards (skyr, quark, eggs) before bed`;
  }
  if (hour >= 16) {
    return `Snack with carbohydrate around ${clock(session.start, 75)} (banana, bread with jam), dinner with protein afterwards`;
  }
  if (hour < 10) {
    return 'Something light beforehand if you train within an hour of waking, breakfast with protein afterwards';
  }
  return 'Eat a normal meal two to three hours before, and one with protein within two hours after';
}

export interface SchemeSession extends TrainingSession {
  focus: string;
  /** A caution drawn from the days around it, when there is one. */
  caution?: string;
  fuel: string;
}

export interface SchemeDay {
  key: string;
  sessions: SchemeSession[];
  /** For a day without training: what would help most. */
  restNote?: string;
}

export interface WeekScheme {
  start: string;
  days: SchemeDay[];
  totalMinutes: number;
  /** Observations about the week as a whole. */
  notes: string[];
}

/**
 * The week as a scheme: what each planned session is for, what to watch
 * given the days around it, and what the free days are best used for.
 * It never moves or adds a session; the calendar stays the plan.
 */
export function weekScheme(sessions: TrainingSession[], today: string): WeekScheme {
  const start = weekStart(today);
  const keys = Array.from({length: 7}, (_, index) => addDays(start, index));
  const byDay = new Map(keys.map(key => [key, [] as TrainingSession[]]));
  for (const session of sessions) byDay.get(dayKey(session.start))?.push(session);

  const sportsOn = (key: string) => (byDay.get(key) ?? []).map(entry => entry.sport);
  const isTraining = (key: string) => sportsOn(key).length > 0;

  const days: SchemeDay[] = keys.map((key, index) => {
    const todays = byDay.get(key) ?? [];
    const next = sportsOn(addDays(key, 1));
    const previous = sportsOn(addDays(key, -1));
    if (todays.length === 0) {
      const afterLoad = index > 0 && isTraining(keys[index - 1]);
      return {
        key,
        sessions: [],
        restNote: afterLoad
          ? 'Recovery day: a walk or fifteen minutes of mobility, and eat to your target. Rest is when the training pays off'
          : 'Free day. Thirty to forty-five easy minutes of running, cycling or walking fits here, if the week has room for it',
      };
    }
    return {
      key,
      sessions: todays.map(session => {
        let caution: string | undefined;
        if (session.sport === 'strength' && next.some(sport => UPPER_PULL.includes(sport))) {
          caution =
            'Gymnastics or climbing follows tomorrow, so keep shoulders and grip fresh: no pull-ups or overhead work to failure';
        } else if (
          UPPER_PULL.includes(session.sport) &&
          previous.some(sport => UPPER_PULL.includes(sport) || sport === 'strength')
        ) {
          caution =
            'Second upper-body day in a row. Take a longer warm-up and stop a skill when the quality drops';
        }
        return {...session, focus: FOCUS[session.sport], caution, fuel: fuelNote(session)};
      }),
    };
  });

  const all = days.flatMap(day => day.sessions);
  const totalMinutes = all.reduce((sum, session) => sum + session.minutes, 0);
  const notes: string[] = [];
  if (all.length === 0) {
    notes.push('No training in the calendar this week');
  } else {
    const strengthDays = days.filter(day => day.sessions.some(s => STRENGTH.includes(s.sport))).length;
    const enduranceCount = all.filter(session => ENDURANCE.includes(session.sport)).length;
    notes.push(
      strengthDays >= 2
        ? `Strength is covered: ${strengthDays} days load your muscles, at or above the two a week the WHO advises`
        : 'One strength day this week. The WHO advises two; a short session at home counts',
    );
    notes.push(
      enduranceCount >= 2
        ? `Endurance is covered by ${enduranceCount} sessions`
        : enduranceCount === 1
          ? 'One endurance session. A second easy one, 30 to 45 minutes on a free day, is the most useful thing to add'
          : 'No endurance session. Thirty to forty-five easy minutes on a free day is the most useful thing to add',
    );
    let run = 0;
    let longest = 0;
    for (const day of days) {
      run = day.sessions.length > 0 ? run + 1 : 0;
      longest = Math.max(longest, run);
    }
    if (longest >= 4) {
      notes.push(
        `${longest} training days in a row. Guard the first free day after them: sleep, and eat to target`,
      );
    }
    const late = all.filter(session => Number(formatTime(session.start).slice(0, 2)) >= 21);
    if (late.length > 0) {
      notes.push(
        `${late.length} ${late.length === 1 ? 'session starts' : 'sessions start'} at 21:00 or later. Sleep is the cost: plan the next morning accordingly`,
      );
    }
  }
  return {start, days, totalMinutes, notes};
}
