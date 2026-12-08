'use client';

import {List, ListItem} from '@astryxdesign/core/List';
import {StatusDot} from '@astryxdesign/core/StatusDot';
import {Text} from '@astryxdesign/core/Text';
import {eventTimeLabel, sortForDay} from '@/lib/format';
import type {AgendaEvent} from '@/lib/types';

/** One day's events: a fixed time column, then what and where. */
export function AgendaList({
  events,
  now,
  emptyLabel = 'Nothing planned',
}: {
  events: AgendaEvent[];
  /** ISO instant the server rendered at, so both renders agree. */
  now: string;
  emptyLabel?: string;
}) {
  if (events.length === 0) {
    return <Text color="secondary">{emptyLabel}</Text>;
  }
  return (
    <List hasDividers edge="flush">
      {sortForDay(events).map(event => {
        const isOver = !event.isAllDay && event.end <= now;
        const isNow = !event.isAllDay && event.start <= now && now < event.end;
        return (
          <ListItem
            key={event.id}
            href={event.url}
            target={event.url ? '_blank' : undefined}
            rel={event.url ? 'noopener noreferrer' : undefined}
            startContent={
              <Text
                hasTabularNumbers
                color="secondary"
                style={{inlineSize: '6.75rem'}}>
                {eventTimeLabel(event)}
              </Text>
            }
            label={
              <Text
                color={isOver ? 'secondary' : 'primary'}
                weight={isNow ? 'medium' : undefined}>
                {event.title}
              </Text>
            }
            description={event.location}
            endContent={
              isNow ? <StatusDot variant="accent" label="Happening now" /> : undefined
            }
          />
        );
      })}
    </List>
  );
}
