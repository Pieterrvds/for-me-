'use client';

import {VStack} from '@astryxdesign/core/Stack';
import {AgendaList} from '@/components/AgendaList';
import {ConnectState} from '@/components/ConnectState';
import {Block, PageFrame} from '@/components/PageFrame';
import {AGENDA_DAYS} from '@/lib/config';
import {
  addDays,
  dayKey,
  eventsOn,
  formatDayShort,
  relativeDayLabel,
  weatherLabel,
} from '@/lib/format';
import type {AgendaData, WeatherDay} from '@/lib/types';

function forecastNote(day: WeatherDay | undefined): string | undefined {
  if (!day) return undefined;
  return `${weatherLabel(day.code)}, ${Math.round(day.low)} to ${Math.round(day.high)}°, gusts ${Math.round(day.gusts)} km/h`;
}

export function AgendaView({
  now,
  agenda,
  forecast,
}: {
  now: string;
  agenda: AgendaData;
  /** Daily outlook for the days the forecast reaches. */
  forecast: WeatherDay[];
}) {
  const today = dayKey(now);
  const days = Array.from({length: AGENDA_DAYS}, (_, i) => addDays(today, i));
  const isShown = agenda.state === 'connected' || agenda.state === 'local';
  const count = days.reduce(
    (sum, day) => sum + eventsOn(agenda.events, day).length,
    0,
  );

  return (
    <PageFrame
      title="Agenda"
      contentWidth={960}
      meta={
        isShown
          ? `${formatDayShort(days[0])} to ${formatDayShort(days.at(-1)!)}, ${count} ${count === 1 ? 'entry' : 'entries'}`
          : undefined
      }>
      {isShown ? (
        <VStack gap={8}>
          {days.map(day => (
            <Block
              key={day}
              title={relativeDayLabel(day, today)}
              note={
                [
                  day === today || day === addDays(today, 1)
                    ? formatDayShort(day)
                    : undefined,
                  forecastNote(forecast.find(entry => entry.date === day)),
                ]
                  .filter(Boolean)
                  .join(', ') || undefined
              }>
              <AgendaList events={eventsOn(agenda.events, day)} now={now} />
            </Block>
          ))}
        </VStack>
      ) : (
        <ConnectState
          source="calendar"
          state={agenda.state as 'disconnected' | 'locked' | 'error'}
          detail={agenda.detail}
        />
      )}
    </PageFrame>
  );
}
