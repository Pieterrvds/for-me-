import 'server-only';
import {readFile} from 'node:fs/promises';
import path from 'node:path';
import {AGENDA_DAYS} from './config';
import {personalDataAllowed} from './auth';
import {parseSportWords, sportOf} from './training';
import type {
  AgendaData,
  AgendaEvent,
  PersonalState,
} from './types';

// Google is reached with one long-lived refresh token for one person, kept
// in the environment. `npm run google:auth` produces it. The calendar is a
// read-only scope; tasks is the one scope that may write, so a task ticked
// off here is ticked off in Google too (see tasks.ts).

const TOKEN_URL = 'https://oauth2.googleapis.com/token';
const CALENDAR_API = 'https://www.googleapis.com/calendar/v3';
/** Days of history kept, so a week view can show its earlier days. */
const AGENDA_PAST_DAYS = 7;

let cachedToken: {value: string; expiresAt: number} | null = null;

export function isGoogleConfigured(): boolean {
  return Boolean(
    process.env.GOOGLE_CLIENT_ID &&
      process.env.GOOGLE_CLIENT_SECRET &&
      process.env.GOOGLE_REFRESH_TOKEN,
  );
}

let pendingToken: Promise<string> | null = null;

/** A page asks several things at once; they share one token request. */
function accessToken(): Promise<string> {
  if (cachedToken && cachedToken.expiresAt > Date.now() + 60_000) {
    return Promise.resolve(cachedToken.value);
  }
  pendingToken ??= requestToken().finally(() => {
    pendingToken = null;
  });
  return pendingToken;
}

async function requestToken(): Promise<string> {
  const res = await fetch(TOKEN_URL, {
    method: 'POST',
    cache: 'no-store',
    signal: AbortSignal.timeout(8_000),
    body: new URLSearchParams({
      client_id: process.env.GOOGLE_CLIENT_ID!,
      client_secret: process.env.GOOGLE_CLIENT_SECRET!,
      refresh_token: process.env.GOOGLE_REFRESH_TOKEN!,
      grant_type: 'refresh_token',
    }),
  });
  const body = (await res.json()) as {
    access_token?: string;
    expires_in?: number;
    error?: string;
    error_description?: string;
  };
  if (!res.ok || !body.access_token) {
    throw new Error(
      body.error === 'invalid_grant'
        ? 'Google no longer accepts the refresh token. Run npm run google:auth again.'
        : `Google token exchange failed: ${body.error_description ?? body.error ?? res.status}`,
    );
  }
  cachedToken = {
    value: body.access_token,
    expiresAt: Date.now() + (body.expires_in ?? 3600) * 1000,
  };
  return cachedToken.value;
}

/** A refusal from a Google API, with the reason Google gave when it gave one. */
export class GoogleError extends Error {
  constructor(
    readonly status: number,
    /** For example ACCESS_TOKEN_SCOPE_INSUFFICIENT or SERVICE_DISABLED. */
    readonly reason: string | undefined,
    pathname: string,
  ) {
    super(`Google answered ${status} for ${pathname}`);
  }
}

/** One authorised request. Sends `body` as JSON; returns null for an empty answer. */
export async function googleRequest<T>(
  url: string,
  init: {method?: 'GET' | 'POST' | 'PATCH' | 'DELETE'; body?: unknown} = {},
): Promise<T> {
  const res = await fetch(url, {
    method: init.method ?? 'GET',
    cache: 'no-store',
    signal: AbortSignal.timeout(8_000),
    headers: {
      authorization: `Bearer ${await accessToken()}`,
      ...(init.body === undefined ? {} : {'content-type': 'application/json'}),
    },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
  });
  if (!res.ok) {
    const problem = (await res.json().catch(() => null)) as {
      error?: {details?: {reason?: string}[]; errors?: {reason?: string}[]};
    } | null;
    const reason =
      problem?.error?.details?.find(detail => detail.reason)?.reason ??
      problem?.error?.errors?.[0]?.reason;
    throw new GoogleError(res.status, reason, new URL(url).pathname);
  }
  return (res.status === 204 ? null : await res.json()) as T;
}

const googleGet = <T>(url: string) => googleRequest<T>(url);

/** Why personal data is unavailable, or null when Google should be asked. */
function gate(): PersonalState | null {
  if (!isGoogleConfigured()) return 'disconnected';
  if (!personalDataAllowed()) return 'locked';
  return null;
}

/**
 * Development aid: a private export in data/private (git-ignored) stands in
 * for Google when no credentials are set. Never read in production.
 */
async function readPrivate<T>(file: string): Promise<T | null> {
  if (process.env.NODE_ENV === 'production') return null;
  try {
    const raw = await readFile(
      path.join(process.cwd(), 'data', 'private', file),
      'utf8',
    );
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

interface GoogleEvent {
  id: string;
  summary?: string;
  status?: string;
  location?: string;
  htmlLink?: string;
  start?: {date?: string; dateTime?: string};
  end?: {date?: string; dateTime?: string};
  /** Only in the local export: which calendar the event came from. */
  calendarName?: string;
}

/**
 * Your own names for training sessions, as word:sport pairs. NEXT_SPORT_WORDS
 * is the name to use; the two others are read so an older setting keeps
 * working. Read here, on the server, and never sent to the browser.
 */
const OWN_SPORT_WORDS = parseSportWords(
  process.env.NEXT_SPORT_WORDS ??
    process.env.SPORT_WORDS ??
    process.env.NEXT_PUBLIC_SPORT_WORDS ??
    '',
);

interface GoogleCalendar {
  id: string;
  summary?: string;
  summaryOverride?: string;
  primary?: boolean;
  selected?: boolean;
}

function toAgendaEvent(event: GoogleEvent, calendar?: string): AgendaEvent | null {
  const start = event.start?.dateTime ?? event.start?.date;
  const end = event.end?.dateTime ?? event.end?.date;
  if (!start || !end || event.status === 'cancelled') return null;
  const agendaEvent: AgendaEvent = {
    id: event.id,
    title: event.summary?.trim() || 'Untitled event',
    start,
    end,
    isAllDay: Boolean(event.start?.date),
    location: event.location,
    url: event.htmlLink,
    calendar: calendar ?? event.calendarName,
  };
  return {...agendaEvent, sport: sportOf(agendaEvent, OWN_SPORT_WORDS) ?? undefined};
}

export async function getAgenda(): Promise<AgendaData> {
  const blocked = gate();
  if (blocked) {
    const local = await readPrivate<{events: GoogleEvent[]}>('calendar.json');
    if (blocked === 'disconnected' && local) {
      return {
        state: 'local',
        events: local.events
          .map(event => toAgendaEvent(event))
          .filter((event): event is AgendaEvent => event !== null),
      };
    }
    return {state: blocked, events: []};
  }
  try {
    // Every calendar ticked in Google Calendar, not just the main one:
    // sport, work and projects each live in their own.
    const list = await googleGet<{items?: GoogleCalendar[]}>(
      `${CALENDAR_API}/users/me/calendarList?minAccessRole=reader&maxResults=50`,
    );
    const calendars = (list.items ?? []).filter(
      calendar => calendar.selected !== false || calendar.primary,
    );
    const params = new URLSearchParams({
      timeMin: new Date(Date.now() - AGENDA_PAST_DAYS * 86_400_000).toISOString(),
      timeMax: new Date(Date.now() + (AGENDA_DAYS + 1) * 86_400_000).toISOString(),
      singleEvents: 'true',
      orderBy: 'startTime',
      maxResults: '250',
    });
    const perCalendar = await Promise.all(
      calendars.map(async calendar => {
        const name = calendar.primary
          ? undefined
          : (calendar.summaryOverride ?? calendar.summary)?.trim();
        const body = await googleGet<{items?: GoogleEvent[]}>(
          `${CALENDAR_API}/calendars/${encodeURIComponent(calendar.id)}/events?${params}`,
        );
        return (body.items ?? []).map(event => toAgendaEvent(event, name));
      }),
    );
    return {
      state: 'connected',
      events: perCalendar
        .flat()
        .filter((event): event is AgendaEvent => event !== null)
        .sort((a, b) => a.start.localeCompare(b.start)),
    };
  } catch (error) {
    return {state: 'error', events: [], detail: (error as Error).message};
  }
}

