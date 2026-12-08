import {LOCALE, TIMEZONE} from './config';
import type {AgendaEvent} from './types';

// Every date on screen is read in one timezone, on the server and in the
// browser alike, so the two renders always agree.

const dayKeyFormat = new Intl.DateTimeFormat('en-CA', {
  timeZone: TIMEZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});
const timeFormat = new Intl.DateTimeFormat(LOCALE, {
  timeZone: TIMEZONE,
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
});
const dayLongFormat = new Intl.DateTimeFormat(LOCALE, {
  timeZone: 'UTC',
  weekday: 'long',
  day: 'numeric',
  month: 'long',
});
const dayShortFormat = new Intl.DateTimeFormat(LOCALE, {
  timeZone: 'UTC',
  weekday: 'short',
  day: 'numeric',
  month: 'short',
});
const priceFormat = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** YYYY-MM-DD of an instant, as the calendar on the wall in Brussels shows it. */
export function dayKey(value: string | number | Date): string {
  return dayKeyFormat.format(new Date(value));
}

export function addDays(key: string, days: number): string {
  const date = new Date(`${key}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export function formatTime(value: string): string {
  return timeFormat.format(new Date(value));
}

/** "Wednesday 9 December" from a YYYY-MM-DD key. */
export function formatDayLong(key: string): string {
  return dayLongFormat.format(new Date(`${key}T00:00:00Z`)).replace(',', '');
}

/** "Wed 9 Dec" from a YYYY-MM-DD key. */
export function formatDayShort(key: string): string {
  return dayShortFormat.format(new Date(`${key}T00:00:00Z`)).replace(',', '');
}

export function relativeDayLabel(key: string, todayKey: string): string {
  if (key === todayKey) return 'Today';
  if (key === addDays(todayKey, 1)) return 'Tomorrow';
  if (key === addDays(todayKey, -1)) return 'Yesterday';
  return formatDayLong(key);
}

export function formatPrice(value: number): string {
  return priceFormat.format(value);
}

export function formatSigned(value: number, digits = 2): string {
  const sign = value > 0 ? '+' : value < 0 ? '−' : '';
  return `${sign}${Math.abs(value).toFixed(digits)}`;
}

export function formatPct(value: number | null): string {
  return value === null ? 'n/a' : `${formatSigned(value)}%`;
}

export function eventsOn(events: AgendaEvent[], key: string): AgendaEvent[] {
  return events.filter(event => {
    if (event.isAllDay) return event.start <= key && key < event.end;
    return dayKey(event.start) === key;
  });
}

/** All-day first, then by clock time. */
export function sortForDay(events: AgendaEvent[]): AgendaEvent[] {
  return [...events].sort((a, b) => {
    if (a.isAllDay !== b.isAllDay) return a.isAllDay ? -1 : 1;
    return a.start.localeCompare(b.start);
  });
}

export function eventTimeLabel(event: AgendaEvent): string {
  if (event.isAllDay) return 'All day';
  return `${formatTime(event.start)} – ${formatTime(event.end)}`;
}

/** WMO weather codes, as Open-Meteo reports them, in plain words. */
export function weatherLabel(code: number): string {
  if (code === 0) return 'Clear';
  if (code <= 2) return 'Partly cloudy';
  if (code === 3) return 'Overcast';
  if (code === 45 || code === 48) return 'Fog';
  if (code >= 51 && code <= 57) return 'Drizzle';
  if (code >= 61 && code <= 67) return 'Rain';
  if (code >= 71 && code <= 77) return 'Snow';
  if (code >= 80 && code <= 82) return 'Showers';
  if (code === 85 || code === 86) return 'Snow showers';
  if (code >= 95) return 'Thunderstorm';
  return 'Unsettled';
}

/**
 * The first run of hours in which rain is unlikely, for planning work
 * outdoors. Hours are local wall-clock strings, so no timezone maths.
 */
export function dryWindow(
  hours: {time: string; rainChance: number}[],
  threshold = 30,
  minHours = 2,
): {from: string; to: string} | null {
  let start = -1;
  for (let i = 0; i <= hours.length; i++) {
    const isDry = i < hours.length && hours[i].rainChance < threshold;
    if (isDry && start < 0) start = i;
    if (!isDry && start >= 0) {
      if (i - start >= minHours) {
        const endHour = (Number(hours[i - 1].time.slice(11, 13)) + 1) % 24;
        return {
          from: hours[start].time.slice(11, 16),
          to: `${String(endHour).padStart(2, '0')}:00`,
        };
      }
      start = -1;
    }
  }
  return null;
}

/**
 * Whether the US cash session (09:30 to 16:00 New York, weekdays) is open,
 * and when it next changes, in the app's timezone. Exchange holidays are
 * not known here.
 */
export function usMarketStatus(now: string): {isOpen: boolean; label: string} {
  const at = new Date(now);
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-US', {
      timeZone: 'America/New_York',
      weekday: 'short',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    })
      .formatToParts(at)
      .map(part => [part.type, part.value]),
  );
  const minutes = (Number(parts.hour) % 24) * 60 + Number(parts.minute);
  const isWeekday = !['Sat', 'Sun'].includes(parts.weekday);
  const open = 9 * 60 + 30;
  const close = 16 * 60;
  const local = (deltaMinutes: number) =>
    formatTime(new Date(at.getTime() + deltaMinutes * 60_000).toISOString());

  if (isWeekday && minutes >= open && minutes < close) {
    return {isOpen: true, label: `US market open until ${local(close - minutes)}`};
  }
  if (isWeekday && minutes < open) {
    return {isOpen: false, label: `US market opens at ${local(open - minutes)}`};
  }
  return {isOpen: false, label: 'US market closed'};
}
