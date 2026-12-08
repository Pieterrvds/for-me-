// Everything personal about this dashboard lives here: what to watch,
// which feeds to read, and which clock to use.

export const APP_NAME = 'Daybook';
export const TIMEZONE = 'Europe/Brussels';
export const LOCALE = 'en-GB';

export type WatchKind = 'stock' | 'etf';

export interface WatchItem {
  symbol: string;
  name: string;
  kind: WatchKind;
  /** Search phrase for the per-ticker news feed. */
  newsQuery: string;
}

export const WATCHLIST: WatchItem[] = [
  {symbol: 'NVDA', name: 'NVIDIA', kind: 'stock', newsQuery: 'NVIDIA stock'},
  {
    symbol: 'TTWO',
    name: 'Take-Two Interactive',
    kind: 'stock',
    newsQuery: '"Take-Two Interactive"',
  },
  {symbol: 'SPCX', name: 'SpaceX', kind: 'stock', newsQuery: 'SpaceX stock'},
  {
    symbol: 'SMH',
    name: 'VanEck Semiconductor ETF',
    kind: 'etf',
    newsQuery: 'semiconductor ETF',
  },
  {
    symbol: 'SOXX',
    name: 'iShares Semiconductor ETF',
    kind: 'etf',
    newsQuery: 'semiconductor stocks',
  },
];

export interface Feed {
  source: string;
  url: string;
}

export const TECH_FEEDS: Feed[] = [
  {source: 'Hacker News', url: 'https://hnrss.org/frontpage?points=150'},
  {
    source: 'Ars Technica',
    url: 'https://feeds.arstechnica.com/arstechnica/technology-lab',
  },
  {source: 'The Verge', url: 'https://www.theverge.com/rss/index.xml'},
  {source: 'TechCrunch', url: 'https://techcrunch.com/feed/'},
];

/**
 * Alpha Vantage's free key allows 25 requests a day and one a second.
 * Daily closes only change once per trading day, so two refreshes a day
 * for five tickers (10 requests) leaves room to spare.
 */
export const MARKET_REVALIDATE_SECONDS = 12 * 60 * 60;
export const NEWS_REVALIDATE_SECONDS = 15 * 60;
export const AGENDA_DAYS = 7;

/**
 * Where the weather strip looks. Set WEATHER_LAT, WEATHER_LON and
 * WEATHER_PLACE in the environment to move it; nothing about where you
 * live or work needs to sit in this repository.
 */
export const WEATHER = {
  latitude: Number(process.env.WEATHER_LAT ?? 50.85),
  longitude: Number(process.env.WEATHER_LON ?? 4.35),
  place: process.env.WEATHER_PLACE ?? 'Brussels',
};

/** Launch provider followed on the Markets page, as Launch Library names it. */
export const LAUNCH_PROVIDER = 'SpaceX';
