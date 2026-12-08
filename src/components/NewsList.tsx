'use client';

import {List, ListItem} from '@astryxdesign/core/List';
import {Text} from '@astryxdesign/core/Text';
import {Timestamp} from '@astryxdesign/core/Timestamp';
import {TIMEZONE} from '@/lib/config';
import type {NewsItem} from '@/lib/types';

export function NewsList({items}: {items: NewsItem[]}) {
  if (items.length === 0) {
    return <Text color="secondary">No stories in this view</Text>;
  }
  return (
    <List hasDividers edge="flush">
      {items.map(item => (
        <ListItem
          key={item.url}
          href={item.url}
          target="_blank"
          rel="noopener noreferrer"
          align="first-line"
          label={<Text maxLines={2}>{item.title}</Text>}
          description={
            item.symbols.length > 0
              ? `${item.source}, on ${item.symbols.join(' and ')}`
              : item.source
          }
          endContent={
            <Timestamp
              value={item.publishedAt}
              format="relative_short"
              timezoneID={TIMEZONE}
            />
          }
        />
      ))}
    </List>
  );
}
