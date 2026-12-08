'use client';

import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {Card} from '@astryxdesign/core/Card';
import {HStack, VStack} from '@astryxdesign/core/Stack';
import {Text} from '@astryxdesign/core/Text';
import {formatDayShort, formatPrice, formatSigned} from '@/lib/format';
import type {Quote} from '@/lib/types';

const AXIS_TICK = {
  fontSize: 12,
  fill: 'var(--color-text-secondary)',
};
const GRID = 'var(--color-border)';
const LEAD = 'var(--color-accent)';
// The data grays are tuned for fills, so the pale step that recedes on a
// light page would glare on a dark one; each mode takes its own step.
const QUIET =
  'light-dark(var(--color-data-gray-3), var(--color-data-gray-4))';

/** First session of each month, so the axis reads as a calendar. */
function monthTicks(dates: string[]): string[] {
  return dates.filter(
    (date, index) => index > 0 && date.slice(0, 7) !== dates[index - 1].slice(0, 7),
  );
}

/**
 * Round axis steps (1, 2, 2.5 or 5 times a power of ten) that cover the
 * values, so the price axis reads 120, 160, 200 and not 116, 151, 186.
 */
function niceTicks(min: number, max: number, target = 4): number[] {
  const rough = (max - min) / target || 1;
  const magnitude = 10 ** Math.floor(Math.log10(rough));
  const factor = [1, 2, 2.5, 5, 10].find(f => f * magnitude >= rough) ?? 10;
  const step = factor * magnitude;
  const first = Math.floor(min / step) * step;
  const ticks: number[] = [];
  for (let tick = first; tick < max + step; tick += step) {
    ticks.push(Number(tick.toFixed(6)));
  }
  return ticks;
}

const axisPrice = (value: number) =>
  '$' + (Number.isInteger(value) ? String(value) : value.toFixed(1));

const monthLabel = (date: string) =>
  new Intl.DateTimeFormat('en-GB', {month: 'short', timeZone: 'UTC'}).format(
    new Date(`${date}T00:00:00Z`),
  );

function TooltipCard({title, rows}: {title: string; rows: [string, string][]}) {
  return (
    <Card padding={3} elevation="med">
      <VStack gap={1}>
        <Text type="supporting" color="secondary">
          {title}
        </Text>
        {rows.map(([label, value]) => (
          <HStack key={label} gap={4} hAlign="between">
            <Text type="supporting">{label}</Text>
            <Text type="supporting" hasTabularNumbers>
              {value}
            </Text>
          </HStack>
        ))}
      </VStack>
    </Card>
  );
}

interface TooltipProps {
  active?: boolean;
  label?: string;
  payload?: {name: string; value: number; dataKey: string}[];
}

// Recharts clones the element given as `content` and adds the hover state,
// so both tooltips are ordinary components declared once, out here.
function PerformanceTooltip({active, label, payload}: TooltipProps) {
  if (!active || !payload?.length || !label) return null;
  return (
    <TooltipCard
      title={formatDayShort(label)}
      rows={[...payload]
        .sort((a, b) => b.value - a.value)
        .map(entry => [entry.dataKey, `${formatSigned(entry.value, 1)}%`])}
    />
  );
}

function PriceTooltip({
  active,
  label,
  payload,
  symbol,
}: TooltipProps & {symbol: string}) {
  if (!active || !payload?.length || !label) return null;
  return (
    <TooltipCard
      title={formatDayShort(label)}
      rows={[[symbol, formatPrice(payload[0].value)]]}
    />
  );
}

/**
 * Every ticker restated as percent change since the first session shown,
 * so a $130 share and a $420 fund can share one axis. The chosen ticker
 * takes the accent; the rest stay in the background.
 */
export function PerformanceChart({
  quotes,
  lead,
  height = 260,
}: {
  quotes: Quote[];
  lead: string;
  height?: number;
}) {
  const dates = quotes[0]?.closes.map(point => point.date) ?? [];
  const data = dates.map(date => {
    const row: Record<string, number | string> = {date};
    for (const quote of quotes) {
      const base = quote.closes[0]?.close;
      const point = quote.closes.find(entry => entry.date === date);
      if (base && point) row[quote.symbol] = (point.close / base - 1) * 100;
    }
    return row;
  });
  // Draw the lead last so it sits on top of the others.
  const ordered = [...quotes].sort(
    (a, b) => Number(a.symbol === lead) - Number(b.symbol === lead),
  );

  return (
    <ResponsiveContainer width="100%" height={height}>
      <LineChart data={data} margin={{top: 8, right: 8, left: 0, bottom: 0}}>
        <CartesianGrid horizontal vertical={false} stroke={GRID} />
        <XAxis
          dataKey="date"
          ticks={monthTicks(dates)}
          tickFormatter={monthLabel}
          tick={AXIS_TICK}
          axisLine={false}
          tickLine={false}
        />
        <YAxis
          tickFormatter={(value: number) => `${formatSigned(value, 0)}%`}
          tick={AXIS_TICK}
          axisLine={false}
          tickLine={false}
          width={48}
        />
        <ReferenceLine y={0} stroke="var(--color-border-emphasized)" />
        <Tooltip content={<PerformanceTooltip />} cursor={{stroke: GRID}} />
        {ordered.map(quote => (
          <Line
            key={quote.symbol}
            type="linear"
            dataKey={quote.symbol}
            stroke={quote.symbol === lead ? LEAD : QUIET}
            strokeWidth={quote.symbol === lead ? 2 : 1.25}
            dot={false}
            isAnimationActive={false}
          />
        ))}
      </LineChart>
    </ResponsiveContainer>
  );
}

/** One ticker's closing price over the chosen number of sessions. */
export function PriceChart({
  quote,
  sessions,
  height = 320,
}: {
  quote: Quote;
  sessions: number;
  height?: number;
}) {
  const data = quote.closes.slice(-sessions);
  const dates = data.map(point => point.date);
  const values = data.map(point => point.close);
  const ticks = niceTicks(Math.min(...values), Math.max(...values));

  return (
    <ResponsiveContainer width="100%" height={height}>
      <LineChart data={data} margin={{top: 8, right: 8, left: 0, bottom: 0}}>
        <CartesianGrid horizontal vertical={false} stroke={GRID} />
        <XAxis
          dataKey="date"
          ticks={
            sessions <= 30
              ? dates.filter((_, index) => index % 5 === 0)
              : monthTicks(dates)
          }
          tickFormatter={sessions <= 30 ? formatDayShort : monthLabel}
          tick={AXIS_TICK}
          axisLine={false}
          tickLine={false}
          minTickGap={24}
        />
        <YAxis
          domain={[ticks[0], ticks[ticks.length - 1]]}
          ticks={ticks}
          tickFormatter={axisPrice}
          tick={AXIS_TICK}
          axisLine={false}
          tickLine={false}
          width={52}
        />
        <Tooltip content={<PriceTooltip symbol={quote.symbol} />} cursor={{stroke: GRID}} />
        <Line
          type="linear"
          dataKey="close"
          stroke={LEAD}
          strokeWidth={2}
          dot={false}
          isAnimationActive={false}
        />
      </LineChart>
    </ResponsiveContainer>
  );
}
