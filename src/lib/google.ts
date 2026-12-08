import 'server-only';
import {readFile} from 'node:fs/promises';
import path from 'node:path';
import {AGENDA_DAYS} from './config';
import {personalDataAllowed} from './auth';
import type {
  AgendaData,
  AgendaEvent,
  MailData,
  MailMessage,
  PersonalState,
} from './types';

// Google is read with one long-lived refresh token for one person, kept in
// the environment. `npm run google:auth` produces it. Nothing here writes
// to the calendar or the mailbox: both scopes are read-only.

const TOKEN_URL = 'https://oauth2.googleapis.com/token';
const CALENDAR_URL =
  'https://www.googleapis.com/calendar/v3/calendars/primary/events';
const GMAIL_URL = 'https://gmail.googleapis.com/gmail/v1/users/me';
const INBOX_QUERY = 'in:inbox newer_than:7d';
const INBOX_SIZE = 15;

let cachedToken: {value: string; expiresAt: number} | null = null;

export function isGoogleConfigured(): boolean {
  return Boolean(
    process.env.GOOGLE_CLIENT_ID &&
      process.env.GOOGLE_CLIENT_SECRET &&
      process.env.GOOGLE_REFRESH_TOKEN,
  );
}

async function accessToken(): Promise<string> {
  if (cachedToken && cachedToken.expiresAt > Date.now() + 60_000) {
    return cachedToken.value;
  }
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

async function googleGet<T>(url: string): Promise<T> {
  const res = await fetch(url, {
    cache: 'no-store',
    signal: AbortSignal.timeout(8_000),
    headers: {authorization: `Bearer ${await accessToken()}`},
  });
  if (!res.ok) throw new Error(`Google answered ${res.status} for ${new URL(url).pathname}`);
  return (await res.json()) as T;
}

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
}

function toAgendaEvent(event: GoogleEvent): AgendaEvent | null {
  const start = event.start?.dateTime ?? event.start?.date;
  const end = event.end?.dateTime ?? event.end?.date;
  if (!start || !end || event.status === 'cancelled') return null;
  return {
    id: event.id,
    title: event.summary?.trim() || 'Untitled event',
    start,
    end,
    isAllDay: Boolean(event.start?.date),
    location: event.location,
    url: event.htmlLink,
  };
}

export async function getAgenda(): Promise<AgendaData> {
  const blocked = gate();
  if (blocked) {
    const local = await readPrivate<{events: GoogleEvent[]}>('calendar.json');
    if (blocked === 'disconnected' && local) {
      return {
        state: 'local',
        events: local.events
          .map(toAgendaEvent)
          .filter((event): event is AgendaEvent => event !== null),
      };
    }
    return {state: blocked, events: []};
  }
  try {
    // Reach back a day so today's earlier events are included whatever
    // timezone the server runs in; the views group by Brussels days.
    const from = new Date(Date.now() - 86_400_000);
    const to = new Date(Date.now() + (AGENDA_DAYS + 1) * 86_400_000);
    const params = new URLSearchParams({
      timeMin: from.toISOString(),
      timeMax: to.toISOString(),
      singleEvents: 'true',
      orderBy: 'startTime',
      maxResults: '100',
    });
    const body = await googleGet<{items?: GoogleEvent[]}>(
      `${CALENDAR_URL}?${params}`,
    );
    return {
      state: 'connected',
      events: (body.items ?? [])
        .map(toAgendaEvent)
        .filter((event): event is AgendaEvent => event !== null),
    };
  } catch (error) {
    return {state: 'error', events: [], detail: (error as Error).message};
  }
}

interface GmailMessage {
  id: string;
  threadId: string;
  snippet?: string;
  labelIds?: string[];
  internalDate?: string;
  payload?: {headers?: {name: string; value: string}[]};
}

function header(message: GmailMessage, name: string): string {
  return (
    message.payload?.headers?.find(
      entry => entry.name.toLowerCase() === name.toLowerCase(),
    )?.value ?? ''
  );
}

/** "Ada Lovelace <ada@example.com>" reads better as just the name. */
function senderName(from: string): string {
  const match = from.match(/^\s*"?([^"<]*?)"?\s*<[^>]+>\s*$/);
  return (match?.[1] || from).trim();
}

function decodeSnippet(value: string): string {
  return value
    .replace(/&#39;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');
}

function toMailMessage(message: GmailMessage): MailMessage {
  return {
    id: message.id,
    from: senderName(header(message, 'From')) || 'Unknown sender',
    subject: header(message, 'Subject') || 'No subject',
    snippet: decodeSnippet(message.snippet ?? ''),
    receivedAt: new Date(Number(message.internalDate ?? 0)).toISOString(),
    isUnread: message.labelIds?.includes('UNREAD') ?? false,
    url: `https://mail.google.com/mail/u/0/#inbox/${message.threadId}`,
  };
}

function summarise(state: PersonalState, messages: MailMessage[]): MailData {
  return {
    state,
    messages,
    unreadCount: messages.filter(message => message.isUnread).length,
  };
}

export async function getMail(): Promise<MailData> {
  const blocked = gate();
  if (blocked) {
    const local = await readPrivate<{messages: MailMessage[]}>('mail.json');
    if (blocked === 'disconnected' && local) {
      return summarise('local', local.messages);
    }
    return summarise(blocked, []);
  }
  try {
    const list = await googleGet<{messages?: {id: string}[]}>(
      `${GMAIL_URL}/messages?${new URLSearchParams({
        q: INBOX_QUERY,
        maxResults: String(INBOX_SIZE),
      })}`,
    );
    const detailParams =
      'format=metadata&metadataHeaders=From&metadataHeaders=Subject';
    const messages = await Promise.all(
      (list.messages ?? []).map(({id}) =>
        googleGet<GmailMessage>(`${GMAIL_URL}/messages/${id}?${detailParams}`),
      ),
    );
    return summarise('connected', messages.map(toMailMessage));
  } catch (error) {
    return {
      ...summarise('error', []),
      detail: (error as Error).message,
    };
  }
}
