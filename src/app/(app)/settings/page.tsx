import type {Metadata} from 'next';
import {isProtected} from '@/lib/auth';
import {
  loadAgenda,
  loadExtras,
  loadMail,
  loadMarket,
  loadNews,
} from '@/lib/data';
import {formatDayShort} from '@/lib/format';
import {isGoogleConfigured} from '@/lib/google';
import {isMarketConfigured} from '@/lib/market';
import type {PersonalState} from '@/lib/types';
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

export default async function SettingsPage() {
  const [agenda, mail, market, news, extras] = await Promise.all([
    loadAgenda(),
    loadMail(),
    loadMarket(),
    loadNews(),
    loadExtras(),
  ]);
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

  return <SettingsView rows={rows} isProtected={isProtected()} />;
}
