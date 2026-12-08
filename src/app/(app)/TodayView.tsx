'use client';

import {useState} from 'react';
import {Grid} from '@astryxdesign/core/Grid';
import {Link} from '@astryxdesign/core/Link';
import {VStack} from '@astryxdesign/core/Stack';
import {Text} from '@astryxdesign/core/Text';
import {AgendaList} from '@/components/AgendaList';
import {PerformanceChart} from '@/components/charts';
import {ConnectState} from '@/components/ConnectState';
import {IntakeBars} from '@/components/IntakeBars';
import {MailList} from '@/components/MailList';
import {NewsList} from '@/components/NewsList';
import {Block, PageFrame} from '@/components/PageFrame';
import {TaskChecklist} from '@/components/TaskChecklist';
import {TickerSwitch} from '@/components/TickerSwitch';
import {WatchlistRows} from '@/components/WatchlistRows';
import {WeatherStrip} from '@/components/WeatherStrip';
import {
  addDays,
  dayKey,
  eventsOn,
  formatDayLong,
  formatDayShort,
  formatTime,
  usMarketStatus,
} from '@/lib/format';
import {dayTargets, isProfileComplete, sumMeals} from '@/lib/nutrition';
import {SPORT_LABEL, trainingSessions, weekScheme} from '@/lib/training';
import type {
  AgendaData,
  Extras,
  HealthData,
  MailData,
  MarketData,
  NewsData,
  TasksData,
} from '@/lib/types';

export function TodayView({
  now,
  agenda,
  mail,
  market,
  news,
  extras,
  health,
  tasks,
}: {
  now: string;
  agenda: AgendaData;
  mail: MailData;
  market: MarketData;
  news: NewsData;
  extras: Extras;
  health: HealthData;
  tasks: TasksData;
}) {
  const [lead, setLead] = useState(market.quotes[0]?.symbol ?? '');
  const today = dayKey(now);
  const tomorrow = addDays(today, 1);
  const hasAgenda = agenda.state === 'connected' || agenda.state === 'local';
  const hasMail = mail.state === 'connected' || mail.state === 'local';
  const unread = mail.messages.filter(message => message.isUnread);

  const todaySessions =
    weekScheme(trainingSessions(agenda.events), today).days.find(
      day => day.key === today,
    )?.sessions ?? [];
  const targets = isProfileComplete(health.profile)
    ? dayTargets(health.profile, todaySessions, Number(today.slice(0, 4)))
    : null;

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

          {tasks.state === 'google' || tasks.state === 'local' ? (
            <Block
              title="Tasks"
              note={tasks.state === 'google' ? 'Google Tasks' : undefined}
              action={<Link href="/tasks">All tasks</Link>}>
              <TaskChecklist data={tasks} today={today} isBrief />
            </Block>
          ) : null}

          {hasAgenda && (todaySessions.length > 0 || health.state === 'ready') ? (
            <Block
              title="Training and food"
              action={<Link href="/training">This week</Link>}>
              <VStack gap={4}>
                {todaySessions.length === 0 ? (
                  <Text color="secondary">No training today</Text>
                ) : (
                  todaySessions.map(session => (
                    <VStack key={session.id} gap={1}>
                      <Text>
                        {session.title}, {formatTime(session.start)} to{' '}
                        {formatTime(session.end)}
                        <Text color="secondary"> · {SPORT_LABEL[session.sport]}</Text>
                      </Text>
                      <Text type="supporting" color="secondary">
                        {session.fuel}
                      </Text>
                    </VStack>
                  ))
                )}
                {targets ? (
                  <IntakeBars
                    intake={sumMeals(health.meals[today] ?? [])}
                    targets={targets}
                  />
                ) : health.state === 'ready' ? (
                  <Text type="supporting" color="secondary">
                    Add your numbers on the Training page for a daily energy and protein target
                  </Text>
                ) : null}
              </VStack>
            </Block>
          ) : null}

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
