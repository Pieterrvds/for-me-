import 'server-only';
import {unstable_cache} from 'next/cache';
import {XMLParser} from 'fast-xml-parser';
import snapshot from '@/data/news-snapshot.json';
import {
  NEWS_REVALIDATE_SECONDS,
  TECH_FEEDS,
  WATCHLIST,
  type Feed,
} from './config';
import type {NewsData, NewsItem, NewsTopic} from './types';

const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: '@_',
  textNodeName: '#text',
});

const MAX_AGE_MS = 4 * 24 * 60 * 60 * 1000;
const PER_FEED = 12;

type XmlNode = Record<string, unknown>;

function text(value: unknown): string {
  if (typeof value === 'string') return value.trim();
  if (typeof value === 'number') return String(value);
  if (value && typeof value === 'object') {
    return text((value as XmlNode)['#text']);
  }
  return '';
}

function asArray<T>(value: T | T[] | undefined): T[] {
  if (value === undefined) return [];
  return Array.isArray(value) ? value : [value];
}

/** Atom links are attributes, and a feed may carry several per entry. */
function atomLink(value: unknown): string {
  const links = asArray(value as XmlNode | XmlNode[] | string);
  for (const link of links) {
    if (typeof link === 'string') return link;
    const rel = link['@_rel'];
    if (!rel || rel === 'alternate') return text(link['@_href']);
  }
  return '';
}

function decodeEntities(value: string): string {
  return value
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
    .replace(/&#x([0-9a-f]+);/gi, (_, code) =>
      String.fromCodePoint(parseInt(code, 16)),
    )
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');
}

export function parseFeed(
  xml: string,
  feed: Feed,
  topic: NewsTopic,
  symbols: string[],
): NewsItem[] {
  const doc = parser.parse(xml) as XmlNode;
  const channel = (doc.rss as XmlNode | undefined)?.channel as
    | XmlNode
    | undefined;
  const atom = doc.feed as XmlNode | undefined;
  const items: NewsItem[] = [];

  for (const node of asArray(channel?.item as XmlNode | XmlNode[])) {
    // Google News appends " - Publisher" and names the publisher in <source>.
    const publisher = text(node.source);
    let title = decodeEntities(text(node.title));
    if (publisher && title.endsWith(` - ${publisher}`)) {
      title = title.slice(0, -publisher.length - 3);
    }
    items.push({
      title,
      url: text(node.link),
      source: publisher || feed.source,
      publishedAt: toIso(text(node.pubDate) || text(node['dc:date'])),
      topic,
      symbols,
    });
  }
  for (const node of asArray(atom?.entry as XmlNode | XmlNode[])) {
    items.push({
      title: decodeEntities(text(node.title)),
      url: atomLink(node.link),
      source: feed.source,
      publishedAt: toIso(text(node.published) || text(node.updated)),
      topic,
      symbols,
    });
  }
  return items.filter(item => item.title && /^https?:\/\//.test(item.url));
}

function toIso(value: string): string {
  const time = Date.parse(value);
  return Number.isNaN(time) ? '' : new Date(time).toISOString();
}

const fetchFeed = unstable_cache(
  async (
    feed: Feed,
    topic: NewsTopic,
    symbols: string[],
  ): Promise<NewsItem[]> => {
    const res = await fetch(feed.url, {
      cache: 'no-store',
      signal: AbortSignal.timeout(6_000),
      headers: {'user-agent': 'daybook-feed-reader'},
    });
    if (!res.ok) throw new Error(`${feed.source} answered ${res.status}`);
    return parseFeed(await res.text(), feed, topic, symbols).slice(0, PER_FEED);
  },
  ['news-feed'],
  {revalidate: NEWS_REVALIDATE_SECONDS},
);

function watchlistFeed(query: string): Feed {
  const q = encodeURIComponent(`${query} when:2d`);
  return {
    source: 'Google News',
    url: `https://news.google.com/rss/search?q=${q}&hl=en-US&gl=US&ceid=US:en`,
  };
}

export async function getNews(): Promise<NewsData> {
  const jobs = [
    ...TECH_FEEDS.map(feed => fetchFeed(feed, 'tech', [])),
    ...WATCHLIST.map(item =>
      fetchFeed(watchlistFeed(item.newsQuery), 'watchlist', [item.symbol]),
    ),
  ];
  const settled = await Promise.allSettled(jobs);
  const cutoff = Date.now() - MAX_AGE_MS;
  const byUrl = new Map<string, NewsItem>();

  for (const result of settled) {
    if (result.status !== 'fulfilled') continue;
    for (const item of result.value) {
      if (!item.publishedAt || Date.parse(item.publishedAt) < cutoff) continue;
      const seen = byUrl.get(item.url);
      if (seen) {
        // The same story can surface for two tickers: keep one row, both tags.
        seen.symbols = [...new Set([...seen.symbols, ...item.symbols])];
      } else {
        byUrl.set(item.url, item);
      }
    }
  }

  const items = [...byUrl.values()].sort((a, b) =>
    b.publishedAt.localeCompare(a.publishedAt),
  );
  if (items.length === 0) {
    return {
      items: snapshot.items as NewsItem[],
      asOf: snapshot.asOf,
      mode: 'snapshot',
    };
  }
  const failed = settled.filter(result => result.status === 'rejected').length;
  return {
    items,
    asOf: new Date().toISOString(),
    mode: failed === 0 ? 'live' : 'mixed',
  };
}
