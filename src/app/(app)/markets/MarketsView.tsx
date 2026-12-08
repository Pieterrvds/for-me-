'use client';

import {useState} from 'react';
import {Grid} from '@astryxdesign/core/Grid';
import {Heading} from '@astryxdesign/core/Heading';
import {List, ListItem} from '@astryxdesign/core/List';
import {
  SegmentedControl,
  SegmentedControlItem,
} from '@astryxdesign/core/SegmentedControl';
import {HStack, VStack} from '@astryxdesign/core/Stack';
import {Text} from '@astryxdesign/core/Text';
import {Change} from '@/components/Change';
import {PriceChart} from '@/components/charts';
import {Block, PageFrame} from '@/components/PageFrame';
import {TickerSwitch} from '@/components/TickerSwitch';
import {WatchlistTable} from '@/components/WatchlistTable';
import {
  dayKey,
  formatDayShort,
  formatPrice,
  formatTime,
  usMarketStatus,
} from '@/lib/format';
import type {Extras, MarketData} from '@/lib/types';

const RANGES = [
  {value: '21', label: '1 month'},
  {value: '63', label: '3 months'},
];

export function MarketsView({
  now,
  market,
  extras,
}: {
  now: string;
  market: MarketData;
  extras: Extras;
}) {
  const [symbol, setSymbol] = useState(market.quotes[0]?.symbol ?? '');
  const [sessions, setSessions] = useState('63');
  const quote = market.quotes.find(entry => entry.symbol === symbol);
  const freshness =
    market.mode === 'snapshot'
      ? `Closes of ${formatDayShort(market.asOf)}, saved copy`
      : `Closes of ${formatDayShort(market.asOf)}`;
  const hasDates = extras.earnings.length > 0 || extras.launches.length > 0;

  // Earnings and launches in one list, soonest first, in one date format.
  const dates = [
    ...extras.earnings.map(entry => ({
      key: `${entry.symbol}-${entry.reportDate}`,
      sort: entry.reportDate,
      label: `${entry.symbol} reports earnings`,
      description:
        entry.estimate === null
          ? `Quarter ending ${formatDayShort(entry.fiscalPeriodEnd)}`
          : `Quarter ending ${formatDayShort(entry.fiscalPeriodEnd)}, estimate ${formatPrice(entry.estimate)} a share`,
      when: formatDayShort(entry.reportDate),
    })),
    ...extras.launches.map(launch => ({
      key: launch.id,
      sort: launch.net,
      label: launch.name.replace(' | ', ': '),
      description: `SpaceX launch, ${launch.status.toLowerCase()}`,
      when: `${formatDayShort(dayKey(launch.net))}, ${formatTime(launch.net)}`,
    })),
  ].sort((a, b) => a.sort.localeCompare(b.sort));

  return (
    <PageFrame
      title="Markets"
      meta={`${usMarketStatus(now).label}. ${freshness}`}
      actions={
        <TickerSwitch
          symbols={market.quotes.map(entry => entry.symbol)}
          value={symbol}
          onChange={setSymbol}
        />
      }>
      <VStack gap={8}>
        {quote ? (
          <VStack gap={4}>
            <HStack hAlign="between" vAlign="end" gap={4} wrap="wrap">
              <VStack gap={1}>
                <Text color="secondary">{quote.name}</Text>
                <HStack gap={3} vAlign="end">
                  <Heading level={1} accessibilityLevel={2} className="figures">
                    {formatPrice(quote.price)}
                  </Heading>
                  <Change value={quote.changePct} />
                  <Text color="secondary">on the day</Text>
                </HStack>
              </VStack>
              <SegmentedControl
                label="Period shown in the chart"
                value={sessions}
                onChange={setSessions}>
                {RANGES.map(range => (
                  <SegmentedControlItem
                    key={range.value}
                    value={range.value}
                    label={range.label}
                  />
                ))}
              </SegmentedControl>
            </HStack>
            <PriceChart quote={quote} sessions={Number(sessions)} />
          </VStack>
        ) : null}

        <Block title="Watchlist" note="Daily closes, adjusted for splits">
          <WatchlistTable quotes={market.quotes} isDetailed />
        </Block>

        {hasDates || extras.fx ? (
          <Grid columns={{minWidth: 360, max: 2}} gap={8} align="start">
            {hasDates ? (
              <Block
                title="Dates ahead"
                note={extras.isFixture ? 'Saved copy' : undefined}>
                <List hasDividers edge="flush">
                  {dates.map(entry => (
                    <ListItem
                      key={entry.key}
                      align="first-line"
                      label={<Text maxLines={2}>{entry.label}</Text>}
                      description={entry.description}
                      endContent={
                        <Text color="secondary" hasTabularNumbers>
                          {entry.when}
                        </Text>
                      }
                    />
                  ))}
                </List>
              </Block>
            ) : null}

            {extras.fx ? (
              <Block
                title="Euro to dollar"
                note={`ECB reference rate of ${formatDayShort(extras.fx.date)}`}>
                <VStack gap={1}>
                  <Heading level={2} accessibilityLevel={3} className="figures">
                    {extras.fx.rate.toFixed(4)}
                  </Heading>
                  <Text color="secondary">
                    {quote
                      ? `One ${quote.symbol} share at ${formatPrice(quote.price)} is €${(quote.price / extras.fx.rate).toFixed(2)}`
                      : `$100 is €${(100 / extras.fx.rate).toFixed(2)}`}
                  </Text>
                </VStack>
              </Block>
            ) : null}
          </Grid>
        ) : null}
      </VStack>
    </PageFrame>
  );
}
