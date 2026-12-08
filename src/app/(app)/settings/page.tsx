import type {Metadata} from 'next';
import {isProtected} from '@/lib/auth';
import {
  loadAgenda,
  loadExtras,
  loadMail,
  loadMarket,
  loadNews,
  loadTasks,
} from '@/lib/data';
import {formatDayShort} from '@/lib/format';
import {isGoogleConfigured} from '@/lib/google';
import {isMarketConfigured} from '@/lib/market';
import {getDevices, getPrefs, pushBlocker, pushPublicKey} from '@/lib/push';
import {storeKind} from '@/lib/store';
import {isVisionConfigured} from '@/lib/vision';
import type {PersonalState, TasksData} from '@/lib/types';
import {SettingsView, type SourceRow} from './SettingsView';

export const metadata: Metadata = {title: 'Settings'};

const PERSONAL: Record<PersonalState, Pick<SourceRow, 'status' | 'tone'>> = {
  connected: {status: 'Live', tone: 'success'},
  local: {status: 'Local copy', tone: 'neutral'},
  disconnected: {status: 'Not connected', tone: 'neutral'},
  locked: {status: 'Held back', tone: 'warning'},
  error: {status: 'Failing', tone: 'error'},
};

function personalNext(state: PersonalState, detail?: string): string {
  switch (state) {
    case 'connected':
      return 'Read-only access through your refresh token';
    case 'local':
      return 'Showing data/private on this machine. Run npm run google:auth for live data';
    case 'disconnected':
      return 'Run npm run google:auth, then set the three GOOGLE_ variables';
    case 'locked':
      return 'Set APP_PASSWORD so this deployment may show private data';
    case 'error':
      return detail ?? 'The last request failed';
  }
}

function tasksRow(tasks: TasksData): SourceRow {
  const base = {id: 'tasks', source: 'Google Tasks'};
  switch (tasks.state) {
    case 'google':
      return {
        ...base,
        status: 'Live',
        tone: 'success',
        next: 'Two-way: a task added or ticked here changes in Google, and the other way round',
      };
    case 'local':
      return {
        ...base,
        status: 'In Daybook',
        tone: tasks.notice ? 'warning' : 'neutral',
        next:
          tasks.notice === 'scope'
            ? 'The refresh token predates tasks. Run npm run google:auth again and replace it'
            : tasks.notice === 'disabled'
              ? 'Switch on the Google Tasks API in your Google Cloud project'
              : 'Kept in the data store until Google is connected, then moved to Google Tasks',
      };
    case 'locked':
      return {...base, status: 'Held back', tone: 'warning', next: 'Set APP_PASSWORD so this deployment may show private data'};
    case 'nostore':
      return {...base, status: 'Not connected', tone: 'neutral', next: 'Connect Google, or a data store to keep tasks in Daybook'};
    case 'error':
      return {...base, status: 'Failing', tone: 'error', next: tasks.detail ?? 'The last request failed'};
  }
}

export default async function SettingsPage() {
  const [agenda, mail, market, news, extras, tasks, devices, prefs] = await Promise.all([
    loadAgenda(),
    loadMail(),
    loadMarket(),
    loadNews(),
    loadExtras(),
    loadTasks(),
    getDevices(),
    getPrefs(),
  ]);
  const store = storeKind();
  const blocker = pushBlocker();
  const hasScheduler = Boolean(process.env.CRON_SECRET);
  const extraRow = (
    id: string,
    source: string,
    isLive: boolean,
    liveNote: string,
  ): SourceRow => ({
    id,
    source,
    status: isLive && !extras.isFixture ? 'Live' : extras.isFixture ? 'Saved copy' : 'Unavailable',
    tone: isLive && !extras.isFixture ? 'success' : 'neutral',
    next:
      isLive && !extras.isFixture
        ? liveNote
        : 'Needs no key. The service could not be reached from here',
  });

  const rows: SourceRow[] = [
    {
      id: 'markets',
      source: 'Markets',
      status:
        market.mode === 'live'
          ? 'Live'
          : market.mode === 'mixed'
            ? 'Partly live'
            : 'Saved copy',
      tone: market.mode === 'snapshot' ? 'neutral' : 'success',
      next:
        market.mode === 'snapshot'
          ? isMarketConfigured()
            ? `Alpha Vantage refused, likely the daily limit. Showing closes of ${formatDayShort(market.asOf)}`
            : `Set ALPHAVANTAGE_API_KEY. Showing closes of ${formatDayShort(market.asOf)}`
          : `Alpha Vantage, closes of ${formatDayShort(market.asOf)}, refreshed twice a day`,
    },
    {
      id: 'news',
      source: 'News',
      status:
        news.mode === 'live'
          ? 'Live'
          : news.mode === 'mixed'
            ? 'Partly live'
            : 'Saved copy',
      tone: news.mode === 'snapshot' ? 'neutral' : 'success',
      next:
        news.mode === 'snapshot'
          ? 'Needs no key. The feeds could not be reached from here'
          : 'RSS feeds and Google News, refreshed every 15 minutes',
    },
    {
      id: 'calendar',
      source: 'Google Calendar',
      ...PERSONAL[agenda.state],
      next: personalNext(agenda.state, agenda.detail),
    },
    {
      id: 'mail',
      source: 'Gmail',
      ...PERSONAL[mail.state],
      next: personalNext(mail.state, mail.detail),
    },
    tasksRow(tasks),
    {
      id: 'store',
      source: 'Data store',
      status: store === 'redis' ? 'Connected' : store === 'file' ? 'Local file' : 'Not set',
      tone: store === 'redis' ? 'success' : store === 'file' ? 'neutral' : 'warning',
      next:
        store === 'redis'
          ? 'Upstash Redis keeps your profile, meals and notification devices'
          : store === 'file'
            ? 'data/private/store.json on this machine. A deployment needs Upstash Redis'
            : 'Set UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN to keep profile and meals',
    },
    {
      id: 'vision',
      source: 'Meal photos',
      status: isVisionConfigured() ? 'Ready' : 'Not connected',
      tone: isVisionConfigured() ? 'success' : 'neutral',
      next: isVisionConfigured()
        ? 'Claude reads the photo once and returns an estimate; only the numbers you confirm are kept'
        : 'Set ANTHROPIC_API_KEY. Meals can be entered by hand without it',
    },
    {
      id: 'push',
      source: 'Notifications',
      status: blocker
        ? 'Not set up'
        : devices.length === 0
          ? 'No device yet'
          : hasScheduler
            ? 'On'
            : 'Test only',
      tone: blocker || devices.length === 0 ? 'neutral' : hasScheduler ? 'success' : 'warning',
      next: blocker
        ? blocker === 'nokeys'
          ? 'Run npm run push:keys and set the lines it prints'
          : blocker === 'nostore'
            ? 'Needs the data store above'
            : 'Set APP_PASSWORD first'
        : devices.length === 0
          ? 'Turn them on for this device in the block below'
          : hasScheduler
            ? `${devices.length} device${devices.length === 1 ? '' : 's'}. A scheduler has to call /api/cron/notify`
            : 'Set CRON_SECRET and schedule /api/cron/notify, or only the test is sent',
    },
    extraRow('weather', 'Weather', Boolean(extras.weather), `Open-Meteo forecast for ${extras.weather?.place ?? 'your place'}`),
    extraRow('launches', 'Launch schedule', extras.launches.length > 0, 'Launch Library 2, refreshed hourly'),
    extraRow('fx', 'Euro to dollar', Boolean(extras.fx), 'ECB reference rate through Frankfurter'),
    {
      id: 'access',
      source: 'Access',
      status: isProtected() ? 'Password' : 'Open',
      tone: isProtected() ? 'success' : isGoogleConfigured() ? 'warning' : 'neutral',
      next: isProtected()
        ? 'Every page asks for the password once a month'
        : 'Set APP_PASSWORD before you deploy with Google connected',
    },
  ];

  return (
    <SettingsView
      rows={rows}
      isProtected={isProtected()}
      notifications={{
        blocker,
        publicKey: pushPublicKey(),
        prefs,
        devices: devices.map(({endpoint, label, addedAt}) => ({endpoint, label, addedAt})),
        hasScheduler,
      }}
    />
  );
}
