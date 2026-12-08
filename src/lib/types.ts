import type {WatchKind} from './config';

export type SourceMode = 'live' | 'snapshot' | 'mixed';

export interface ClosePoint {
  date: string;
  close: number;
}

export interface Quote {
  symbol: string;
  name: string;
  kind: WatchKind;
  price: number;
  change: number;
  changePct: number;
  /** Date of the latest close, YYYY-MM-DD. */
  asOf: string;
  /** Split-adjusted daily closes, oldest first. */
  closes: ClosePoint[];
  perf: {week: number | null; month: number | null; window: number | null};
  high: number;
  low: number;
  isLive: boolean;
}

export interface MarketData {
  quotes: Quote[];
  asOf: string;
  mode: SourceMode;
}

export type NewsTopic = 'tech' | 'watchlist';

export interface NewsItem {
  title: string;
  url: string;
  source: string;
  publishedAt: string;
  topic: NewsTopic;
  symbols: string[];
}

export interface NewsData {
  items: NewsItem[];
  asOf: string;
  mode: SourceMode;
}

export interface AgendaEvent {
  id: string;
  title: string;
  /** ISO datetime, or YYYY-MM-DD for all-day events. */
  start: string;
  /** Exclusive end; same format as start. */
  end: string;
  isAllDay: boolean;
  location?: string;
  url?: string;
}

export interface MailMessage {
  id: string;
  from: string;
  subject: string;
  snippet: string;
  receivedAt: string;
  isUnread: boolean;
  url: string;
}

export type PersonalState =
  /** Google is connected and answered. */
  | 'connected'
  /** A private local export is being shown (development only). */
  | 'local'
  /** No Google credentials are configured. */
  | 'disconnected'
  /** Credentials exist but the deployment has no password, so nothing is shown. */
  | 'locked'
  /** Google refused or failed. */
  | 'error';

export interface AgendaData {
  state: PersonalState;
  events: AgendaEvent[];
  detail?: string;
}

export interface MailData {
  state: PersonalState;
  messages: MailMessage[];
  unreadCount: number;
  detail?: string;
}

export interface WeatherHour {
  /** Local wall-clock time, YYYY-MM-DDTHH:mm. */
  time: string;
  temperature: number;
  rainChance: number;
  gusts: number;
  code: number;
}

export interface WeatherDay {
  date: string;
  code: number;
  high: number;
  low: number;
  rainChance: number;
  gusts: number;
}

export interface Weather {
  place: string;
  current: {
    time: string;
    temperature: number;
    code: number;
    gusts: number;
    precipitation: number;
  };
  hours: WeatherHour[];
  days: WeatherDay[];
}

export interface Launch {
  id: string;
  name: string;
  /** "No earlier than", ISO instant. */
  net: string;
  status: string;
}

export interface FxRate {
  pair: string;
  rate: number;
  date: string;
}

export interface EarningsDate {
  symbol: string;
  reportDate: string;
  fiscalPeriodEnd: string;
  estimate: number | null;
}

/** Each extra arrives on its own; a missing one is simply left out. */
export interface Extras {
  weather: Weather | null;
  launches: Launch[];
  fx: FxRate | null;
  earnings: EarningsDate[];
  /** True when the development fixture stands in for the live APIs. */
  isFixture: boolean;
}
