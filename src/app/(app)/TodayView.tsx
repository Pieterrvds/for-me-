'use client';

import {useState} from 'react';
import {Grid} from '@astryxdesign/core/Grid';
import {Link} from '@astryxdesign/core/Link';
import {VStack} from '@astryxdesign/core/Stack';
import {AgendaList} from '@/components/AgendaList';
import {PerformanceChart} from '@/components/charts';
import {ConnectState} from '@/components/ConnectState';
import {MailList} from '@/components/MailList';
import {NewsList} from '@/components/NewsList';
import {Block, PageFrame} from '@/components/PageFrame';
import {TickerSwitch} from '@/components/TickerSwitch';
import {WatchlistRows} from '@/components/WatchlistRows';
import {WeatherStrip} from '@/components/WeatherStrip';
import {
  addDays,
  dayKey,
  eventsOn,
  formatDayLong,
  formatDayShort,
  usMarketStatus,
} from '@/lib/format';
import type {
  AgendaData,
  Extras,
  MailData,
  MarketData,
  NewsData,
} from '@/lib/types';

export function TodayView({
  now,
  agenda,
  mail,
  market,
  news,
  extras,
}: {
  now: string;
  agenda: AgendaData;
  mail: MailData;
  market: MarketData;
  news: NewsData;
  extras: Extras;
}) {
  const [lead, setLead] = useState(market.quotes[0]?.symbol ?? '');
  const today = dayKey(now);
  const tomorrow = addDays(today, 1);
  const hasAgenda = agenda.state === 'connected' || agenda.state === 'local';
  const hasMail = mail.state === 'connected' || mail.state === 'local';
  const unread = mail.messages.filter(message => message.isUnread);

  // Every block says how fresh it is: which closes, and whether they came
  // from the source just now or from the copy saved with the app.
  const firstSession = market.quotes[0]?.closes[0]?.date ?? market.asOf;
  const watchlistNote = `Since ${formatDayShort(firstSession)}, closes of ${formatDayShort(market.asOf)}${
    market.mode === 'snapshot' ? ', saved copy' : ''
  }`;

  return (
    <PageFrame title={formatDayLong(today)} meta={usMarketStatus(now).label}>
      <Grid columns={{minWidth: 400, max: 2}} gap={8} align="start">
        <VStack gap={8}>
          {extras.weather ? (
            <Block
              title="Weather"
              note={
                extras.isFixture
                  ? `${extras.weather.place}, saved copy`
                  : extras.weather.place
              }>
              <WeatherStrip weather={extras.weather} />
            </Block>
          ) : null}

          <Block title="Agenda" action={<Link href="/agenda">Whole week</Link>}>
            {hasAgenda ? (
              <VStack gap={5}>
                <AgendaList
                  events={eventsOn(agenda.events, today)}
                  now={now}
                  emptyLabel="Nothing planned today"
                />
                <Block title="Tomorrow" note={formatDayShort(tomorrow)}>
                  <AgendaList
                    events={eventsOn(agenda.events, tomorrow)}
                    now={now}
                    emptyLabel="Nothing planned tomorrow"
                  />
                </Block>
              </VStack>
            ) : (
              <ConnectState
                source="calendar"
                state={agenda.state as 'disconnected' | 'locked' | 'error'}
                detail={agenda.detail}
                isCompact
              />
            )}
          </Block>

          <Block
            title="Inbox"
            note={hasMail ? `${mail.unreadCount} unread` : undefined}
            action={<Link href="/mail">All mail</Link>}>
            {hasMail ? (
              <MailList
                messages={(unread.length > 0 ? unread : mail.messages).slice(0, 5)}
                hasSnippets={false}
              />
            ) : (
              <ConnectState
                source="mail"
                state={mail.state as 'disconnected' | 'locked' | 'error'}
                detail={mail.detail}
                isCompact
              />
            )}
          </Block>
        </VStack>

        <VStack gap={8}>
          <Block
            title="Watchlist"
            note={watchlistNote}
            action={
              <TickerSwitch
                symbols={market.quotes.map(quote => quote.symbol)}
                value={lead}
                onChange={setLead}
              />
            }>
            <PerformanceChart quotes={market.quotes} lead={lead} />
            <WatchlistRows
              quotes={market.quotes}
              onSelect={setLead}
            />
          </Block>

          <Block
            title="Headlines"
            note={
              news.mode === 'snapshot'
                ? `Saved copy of ${formatDayShort(news.asOf.slice(0, 10))}`
                : undefined
            }
            action={<Link href="/news">All news</Link>}>
            <NewsList items={news.items.slice(0, 6)} />
          </Block>
        </VStack>
      </Grid>
    </PageFrame>
  );
}
