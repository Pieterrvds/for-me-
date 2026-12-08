import 'server-only';
import {unstable_cache} from 'next/cache';
import snapshot from '@/data/market-snapshot.json';
import {MARKET_REVALIDATE_SECONDS, WATCHLIST, type WatchItem} from './config';
import type {ClosePoint, MarketData, Quote} from './types';

interface Split {
  date: string;
  ratio: number;
}

interface RawSeries {
  /** Unadjusted closes, oldest first. */
  closes: ClosePoint[];
  splits: Split[];
}

const snapshotSeries = snapshot.series as unknown as Record<
  string,
  {splits: Split[]; closes: [string, number][]}
>;

const AV_URL = 'https://www.alphavantage.co/query';
/** The free key allows one request a second; stay clear of it. */
const AV_SPACING_MS = 1300;
/** After a refusal, leave the API alone for a while instead of burning quota. */
const AV_BACKOFF_MS = 30 * 60 * 1000;
/** A one-day move this large on these tickers is a split until proven otherwise. */
const SPLIT_SUSPECT_RATIO = 1.6;

let lastCallAt = 0;
let backoffUntil = 0;

/** One spaced, quota-aware request; returns the body as text. */
async function alphaVantageRaw(params: Record<string, string>): Promise<string> {
  const key = process.env.ALPHAVANTAGE_API_KEY;
  if (!key) throw new Error('ALPHAVANTAGE_API_KEY is not set');
  if (Date.now() < backoffUntil) throw new Error('Alpha Vantage is backing off');

  const wait = lastCallAt + AV_SPACING_MS - Date.now();
  lastCallAt = Math.max(Date.now(), lastCallAt + AV_SPACING_MS);
  if (wait > 0) await new Promise(resolve => setTimeout(resolve, wait));

  const url = `${AV_URL}?${new URLSearchParams({...params, apikey: key})}`;
  const res = await fetch(url, {
    cache: 'no-store',
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new Error(`Alpha Vantage answered ${res.status}`);
  const body = await res.text();
  // Quota and premium refusals arrive as 200 with a prose field, even on
  // endpoints that normally answer in CSV.
  if (body.trimStart().startsWith('{')) {
    const parsed = JSON.parse(body) as Record<string, unknown>;
    const refusal =
      parsed.Note ?? parsed.Information ?? parsed['Error Message'];
    if (typeof refusal === 'string') {
      backoffUntil = Date.now() + AV_BACKOFF_MS;
      throw new Error(refusal.slice(0, 160));
    }
  }
  return body;
}

async function alphaVantage(
  params: Record<string, string>,
): Promise<Record<string, unknown>> {
  return JSON.parse(await alphaVantageRaw(params)) as Record<string, unknown>;
}

/** For the endpoints that answer in CSV: rows as objects keyed by header. */
export async function alphaVantageCsv(
  params: Record<string, string>,
): Promise<Record<string, string>[]> {
  const [head, ...lines] = (await alphaVantageRaw(params)).trim().split(/\r?\n/);
  const keys = head.split(',');
  return lines
    .filter(Boolean)
    .map(line => {
      const cells = line.split(',');
      return Object.fromEntries(keys.map((key, i) => [key, cells[i] ?? '']));
    });
}

// unstable_cache stores only what resolves, so a refusal is never cached
// and the next refresh window tries again.
const fetchDailyCloses = unstable_cache(
  async (symbol: string): Promise<ClosePoint[]> => {
    const body = await alphaVantage({
      function: 'TIME_SERIES_DAILY',
      symbol,
      outputsize: 'compact',
    });
    const series = body['Time Series (Daily)'] as
      | Record<string, Record<string, string>>
      | undefined;
    if (!series) throw new Error(`No daily series for ${symbol}`);
    const closes = Object.entries(series)
      .map(([date, row]) => ({date, close: Number(row['4. close'])}))
      .filter(point => Number.isFinite(point.close))
      .sort((a, b) => a.date.localeCompare(b.date));
    if (closes.length < 2) throw new Error(`Too few closes for ${symbol}`);
    return closes;
  },
  ['av-daily-closes'],
  {revalidate: MARKET_REVALIDATE_SECONDS},
);

const fetchSplits = unstable_cache(
  async (symbol: string): Promise<Split[]> => {
    const body = await alphaVantage({function: 'SPLITS', symbol});
    const rows = (body.data ?? []) as {
      effective_date: string;
      split_factor: string;
    }[];
    return rows
      .map(row => ({date: row.effective_date, ratio: Number(row.split_factor)}))
      .filter(split => Number.isFinite(split.ratio) && split.ratio > 0);
  },
  ['av-splits'],
  {revalidate: 7 * 24 * 60 * 60},
);

function hasSuspectJump(closes: ClosePoint[]): boolean {
  for (let i = 1; i < closes.length; i++) {
    const ratio = closes[i - 1].close / closes[i].close;
    if (ratio > SPLIT_SUSPECT_RATIO || ratio < 1 / SPLIT_SUSPECT_RATIO) {
      return true;
    }
  }
  return false;
}

/** The free daily series is unadjusted: restate closes before each split. */
export function adjustForSplits(
  closes: ClosePoint[],
  splits: Split[],
): ClosePoint[] {
  if (splits.length === 0) return closes;
  return closes.map(point => {
    let close = point.close;
    for (const split of splits) {
      if (point.date < split.date) close /= split.ratio;
    }
    return {date: point.date, close};
  });
}

function fromSnapshot(symbol: string): RawSeries | null {
  const entry = snapshotSeries[symbol];
  if (!entry) return null;
  return {
    closes: entry.closes.map(([date, close]) => ({date, close})),
    splits: entry.splits,
  };
}

async function loadSeries(
  symbol: string,
): Promise<{series: RawSeries; isLive: boolean} | null> {
  const saved = fromSnapshot(symbol);
  if (process.env.ALPHAVANTAGE_API_KEY) {
    try {
      const closes = await fetchDailyCloses(symbol);
      let splits = saved?.splits ?? [];
      if (hasSuspectJump(closes)) {
        try {
          splits = await fetchSplits(symbol);
        } catch {
          // Keep the splits we already know about.
        }
      }
      return {series: {closes, splits}, isLive: true};
    } catch (error) {
      console.warn(`[market] ${symbol}: ${(error as Error).message}`);
    }
  }
  return saved ? {series: saved, isLive: false} : null;
}

function pctFrom(closes: ClosePoint[], sessionsBack: number): number | null {
  const last = closes.at(-1);
  const base = closes.at(-1 - sessionsBack);
  if (!last || !base) return null;
  return (last.close / base.close - 1) * 100;
}

function toQuote(item: WatchItem, raw: RawSeries, isLive: boolean): Quote {
  const closes = adjustForSplits(raw.closes, raw.splits);
  const last = closes.at(-1)!;
  const prev = closes.at(-2) ?? last;
  const values = closes.map(point => point.close);
  return {
    symbol: item.symbol,
    name: item.name,
    kind: item.kind,
    price: last.close,
    change: last.close - prev.close,
    changePct: (last.close / prev.close - 1) * 100,
    asOf: last.date,
    closes,
    perf: {
      week: pctFrom(closes, 5),
      month: pctFrom(closes, 21),
      window: pctFrom(closes, closes.length - 1),
    },
    high: Math.max(...values),
    low: Math.min(...values),
    isLive,
  };
}

export async function getMarket(): Promise<MarketData> {
  const quotes: Quote[] = [];
  // One at a time: the free key refuses bursts.
  for (const item of WATCHLIST) {
    const loaded = await loadSeries(item.symbol);
    if (loaded) quotes.push(toQuote(item, loaded.series, loaded.isLive));
  }
  const liveCount = quotes.filter(quote => quote.isLive).length;
  return {
    quotes,
    asOf: quotes.map(quote => quote.asOf).sort().at(-1) ?? snapshot.asOf,
    mode:
      liveCount === 0
        ? 'snapshot'
        : liveCount === quotes.length
          ? 'live'
          : 'mixed',
  };
}

export function isMarketConfigured(): boolean {
  return Boolean(process.env.ALPHAVANTAGE_API_KEY);
}
