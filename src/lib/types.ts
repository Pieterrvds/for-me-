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
  /** Name of the Google calendar the event sits in, when known. */
  calendar?: string;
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

export type Sport =
  | 'strength'
  | 'gymnastics'
  | 'swimming'
  | 'climbing'
  | 'crossfit'
  | 'running'
  | 'cycling'
  | 'racket'
  | 'team'
  | 'mobility'
  | 'other';

/** A calendar event recognised as training. */
export interface TrainingSession {
  id: string;
  title: string;
  sport: Sport;
  start: string;
  end: string;
  minutes: number;
  location?: string;
}

export interface Profile {
  sex: 'male' | 'female';
  birthYear: number;
  heightCm: number;
  weightKg: number;
  goal: 'lose' | 'maintain' | 'gain';
  /** How much you move at work and at home, sport not counted. */
  dayJob: 'seated' | 'mixed' | 'active';
}

/** What a day asks for, in kilocalories and grams. */
export interface DayTargets {
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  /** Resting need plus daily life, before sport and before the goal. */
  baseKcal: number;
  /** Estimated energy spent in that day's sessions. */
  trainingKcal: number;
}

export interface Meal {
  id: string;
  /** ISO datetime the meal was eaten or logged. */
  at: string;
  name: string;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  source: 'photo' | 'manual';
  /** What the estimate was unsure about, for photo entries. */
  note?: string;
}

/** A meal as estimated from a photo, before the user confirms it. */
export interface MealEstimate {
  isFood: boolean;
  name: string;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  confidence: 'low' | 'medium' | 'high';
  note: string;
  items: {name: string; grams: number; kcal: number}[];
}

export type HealthState =
  /** Profile and meals can be read and saved. */
  | 'ready'
  /** Production without APP_PASSWORD: nothing personal is served. */
  | 'locked'
  /** No place to keep data is configured. */
  | 'nostore';

export interface HealthData {
  state: HealthState;
  profile: Profile | null;
  /** Meals per Brussels day key, for the days asked for. */
  meals: Record<string, Meal[]>;
}

export interface TaskList {
  id: string;
  title: string;
}

export interface TaskItem {
  id: string;
  listId: string;
  title: string;
  notes?: string;
  /** YYYY-MM-DD. Google Tasks keeps a date for a task, never a time. */
  due?: string;
  isDone: boolean;
  completedAt?: string;
  updatedAt: string;
}

export type TasksState =
  /** Read from and written to Google Tasks. */
  | 'google'
  /** Kept in Daybook's own store, until Google Tasks is connected. */
  | 'local'
  | 'locked'
  | 'nostore'
  | 'error';

export interface TasksData {
  state: TasksState;
  lists: TaskList[];
  tasks: TaskItem[];
  /** Why Google is connected and still not the place tasks live. */
  notice?: 'scope' | 'disabled';
  detail?: string;
}

/** Which kinds of message Daybook may push to your devices. */
export interface NotifyPrefs {
  agenda: boolean;
  tasks: boolean;
  training: boolean;
  meals: boolean;
  news: boolean;
  markets: boolean;
}

/** One device that asked for notifications, as the browser describes it. */
export interface PushDevice {
  endpoint: string;
  keys: {p256dh: string; auth: string};
  /** "iPhone, Safari": enough to tell two devices apart in Settings. */
  label: string;
  addedAt: string;
}

export interface PushMessage {
  /** Stable per occasion; a message with an id already sent is skipped. */
  id: string;
  kind: keyof NotifyPrefs | 'test';
  title: string;
  body: string;
  /** Page to open when the notification is tapped. */
  url: string;
}
