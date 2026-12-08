'use client';

import {List, ListItem} from '@astryxdesign/core/List';
import {HStack} from '@astryxdesign/core/Stack';
import {Text} from '@astryxdesign/core/Text';
import {formatPrice} from '@/lib/format';
import type {Quote} from '@/lib/types';
import {Change} from './Change';

/**
 * The watchlist as plain rows for a narrow column: ticker and name on the
 * left, last close and the day's move on the right. Choosing a row puts
 * that ticker in front in the chart above it.
 */
export function WatchlistRows({
  quotes,
  onSelect,
}: {
  quotes: Quote[];
  onSelect: (symbol: string) => void;
}) {
  return (
    <List hasDividers edge="flush">
      {quotes.map(quote => (
        <ListItem
          key={quote.symbol}
          itemKey={quote.symbol}
          onClick={() => onSelect(quote.symbol)}
          label={<Text weight="medium">{quote.symbol}</Text>}
          description={quote.name}
          endContent={
            <HStack gap={4} vAlign="center">
              <Text hasTabularNumbers>{formatPrice(quote.price)}</Text>
              <Change value={quote.changePct} isFixedWidth />
            </HStack>
          }
        />
      ))}
    </List>
  );
}
