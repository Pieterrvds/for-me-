import 'server-only';
import {unstable_cache} from 'next/cache';
import fixture from '@/data/extras-snapshot.json';
import {LAUNCH_PROVIDER, TIMEZONE, WATCHLIST, WEATHER} from './config';
import {alphaVantageCsv} from './market';
import type {
  EarningsDate,
  Extras,
  FxRate,
  Launch,
  Weather,
} from './types';

// The smaller blocks around the main four. Each has its own free source
// and its own cache, and each fails on its own: a page never waits on,
// or breaks because of, a weather service.

async function getJson<T>(url: string): Promise<T> {
  const res = await fetch(url, {
    cache: 'no-store',
    signal: AbortSignal.timeout(6_000),
  });
  if (!res.ok) throw new Error(`${new URL(url).host} answered ${res.status}`);
  return (await res.json()) as T;
}

interface OpenMeteo {
  current: {
    time: string;
    temperature_2m: number;
    weather_code: number;
    wind_gusts_10m: number;
    precipitation: number;
  };
  hourly: {
    time: string[];
    temperature_2m: number[];
    precipitation_probability: number[];
    wind_gusts_10m: number[];
    weather_code: number[];
  };
  daily: {
    time: string[];
    weather_code: number[];
    temperature_2m_max: number[];
    temperature_2m_min: number[];
    precipitation_probability_max: number[];
    wind_gusts_10m_max: number[];
  };
}

// Open-Meteo: no key, 10,000 calls a day, CC BY 4.0.
const fetchWeather = unstable_cache(
  async (latitude: number, longitude: number, place: string): Promise<Weather> => {
    const params = new URLSearchParams({
      latitude: String(latitude),
      longitude: String(longitude),
      current: 'temperature_2m,weather_code,wind_gusts_10m,precipitation',
      hourly: 'temperature_2m,precipitation_probability,wind_gusts_10m,weather_code',
      daily:
        'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,wind_gusts_10m_max',
      timezone: TIMEZONE,
      forecast_days: '4',
      forecast_hours: '12',
    });
    const body = await getJson<OpenMeteo>(
      `https://api.open-meteo.com/v1/forecast?${params}`,
    );
    return {
      place,
      current: {
        time: body.current.time,
        temperature: body.current.temperature_2m,
        code: body.current.weather_code,
        gusts: body.current.wind_gusts_10m,
        precipitation: body.current.precipitation,
      },
      hours: body.hourly.time.map((time, i) => ({
        time,
        temperature: body.hourly.temperature_2m[i],
        rainChance: body.hourly.precipitation_probability[i] ?? 0,
        gusts: body.hourly.wind_gusts_10m[i],
        code: body.hourly.weather_code[i],
      })),
      days: body.daily.time.map((date, i) => ({
        date,
        code: body.daily.weather_code[i],
        high: body.daily.temperature_2m_max[i],
        low: body.daily.temperature_2m_min[i],
        rainChance: body.daily.precipitation_probability_max[i] ?? 0,
        gusts: body.daily.wind_gusts_10m_max[i],
      })),
    };
  },
  ['open-meteo'],
  {revalidate: 30 * 60},
);

// Launch Library 2 allows 15 anonymous requests an hour: ask once an hour.
const fetchLaunches = unstable_cache(
  async (provider: string): Promise<Launch[]> => {
    const params = new URLSearchParams({
      limit: '5',
      lsp__name: provider,
      mode: 'list',
      format: 'json',
    });
    const body = await getJson<{
      results: {id: string; name: string; net: string; status?: {name?: string}}[];
    }>(`https://ll.thespacedevs.com/2.3.0/launches/upcoming/?${params}`);
    return body.results.map(launch => ({
      id: launch.id,
      name: launch.name,
      net: launch.net,
      status: launch.status?.name ?? 'Unknown',
    }));
  },
  ['launch-library'],
  {revalidate: 60 * 60},
);

// Frankfurter republishes the ECB reference rate, set once per working day.
const fetchFx = unstable_cache(
  async (): Promise<FxRate> => {
    const body = await getJson<{date: string; rates: {USD: number}}>(
      'https://api.frankfurter.dev/v1/latest?base=EUR&symbols=USD',
    );
    return {pair: 'EUR/USD', rate: body.rates.USD, date: body.date};
  },
  ['frankfurter-eurusd'],
  {revalidate: 6 * 60 * 60},
);

// One request per company a day. Funds do not report earnings.
const fetchEarnings = unstable_cache(
  async (symbol: string): Promise<EarningsDate[]> => {
    const rows = await alphaVantageCsv({
      function: 'EARNINGS_CALENDAR',
      symbol,
      horizon: '12month',
    });
    return rows
      .filter(row => row.symbol === symbol && row.reportDate)
      .map(row => ({
        symbol,
        reportDate: row.reportDate,
        fiscalPeriodEnd: row.fiscalDateEnding,
        estimate: row.estimate ? Number(row.estimate) : null,
      }));
  },
  ['av-earnings'],
  {revalidate: 24 * 60 * 60},
);

async function loadEarnings(): Promise<EarningsDate[] | null> {
  if (!process.env.ALPHAVANTAGE_API_KEY) return null;
  const dates: EarningsDate[] = [];
  let answered = false;
  for (const item of WATCHLIST.filter(entry => entry.kind === 'stock')) {
    try {
      dates.push(...(await fetchEarnings(item.symbol)));
      answered = true;
    } catch (error) {
      console.warn(`[earnings] ${item.symbol}: ${(error as Error).message}`);
    }
  }
  return answered ? dates : null;
}

function settled<T>(result: PromiseSettledResult<T>, label: string): T | null {
  if (result.status === 'fulfilled') return result.value;
  console.warn(`[extras] ${label}: ${(result.reason as Error).message}`);
  return null;
}

export async function getExtras(): Promise<Extras> {
  const [weatherResult, launchesResult, fxResult, earningsResult] =
    await Promise.allSettled([
      fetchWeather(WEATHER.latitude, WEATHER.longitude, WEATHER.place),
      fetchLaunches(LAUNCH_PROVIDER),
      fetchFx(),
      loadEarnings(),
    ]);
  const weather = settled(weatherResult, 'weather');
  const launches = settled(launchesResult, 'launches');
  const fx = settled(fxResult, 'fx');
  const earnings = settled(earningsResult, 'earnings');

  // Outside production, a saved copy keeps the layout honest to work on
  // when none of the services can be reached. Production shows only live data.
  const nothingLive = !weather && !launches && !fx && !earnings;
  if (nothingLive && process.env.NODE_ENV !== 'production') {
    return {
      weather: fixture.weather,
      launches: fixture.launches,
      fx: fixture.fx,
      earnings: fixture.earnings,
      isFixture: true,
    };
  }

  const today = new Date().toISOString().slice(0, 10);
  return {
    weather,
    launches: launches ?? [],
    fx,
    earnings: (earnings ?? [])
      .filter(entry => entry.reportDate >= today)
      .sort((a, b) => a.reportDate.localeCompare(b.reportDate)),
    isFixture: false,
  };
}
