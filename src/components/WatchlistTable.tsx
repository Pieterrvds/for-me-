'use client';

import {useMediaQuery} from '@astryxdesign/core/hooks';
import {VStack} from '@astryxdesign/core/Stack';
import {
  Table,
  pixel,
  proportional,
  useTableStickyColumns,
} from '@astryxdesign/core/Table';
import type {TableColumn} from '@astryxdesign/core/Table';
import {Text} from '@astryxdesign/core/Text';
import {formatPrice} from '@/lib/format';
import type {Quote} from '@/lib/types';
import {Change} from './Change';

interface Row extends Record<string, unknown> {
  id: string;
  quote: Quote;
}

const nameColumn: TableColumn<Row> = {
  key: 'symbol',
  header: 'Ticker',
  width: proportional(1, {minWidth: 132}),
  renderCell: ({quote}) => (
    <VStack gap={0}>
      <Text weight="medium">{quote.symbol}</Text>
      <Text type="supporting" color="secondary" maxLines={1}>
        {quote.name}
      </Text>
    </VStack>
  ),
};

const priceColumn: TableColumn<Row> = {
  key: 'price',
  header: 'Close',
  width: pixel(104),
  align: 'end',
  renderCell: ({quote}) => (
    <Text hasTabularNumbers>{formatPrice(quote.price)}</Text>
  ),
};

function changeColumn(
  key: string,
  header: string,
  pick: (quote: Quote) => number | null,
): TableColumn<Row> {
  return {
    key,
    header,
    width: pixel(96),
    align: 'end',
    renderCell: ({quote}) => <Change value={pick(quote)} />,
  };
}

const dayColumn = changeColumn('day', 'Day', quote => quote.changePct);

const detailColumns: TableColumn<Row>[] = [
  changeColumn('week', '5 days', quote => quote.perf.week),
  changeColumn('month', '1 month', quote => quote.perf.month),
  changeColumn('window', '3 months', quote => quote.perf.window),
  {
    key: 'range',
    header: '3-month range',
    width: pixel(200),
    align: 'end',
    renderCell: ({quote}) => (
      <Text hasTabularNumbers color="secondary">
        {formatPrice(quote.low)} to {formatPrice(quote.high)}
      </Text>
    ),
  },
];

export function WatchlistTable({
  quotes,
  isDetailed = false,
}: {
  quotes: Quote[];
  isDetailed?: boolean;
}) {
  const columns = isDetailed
    ? [nameColumn, priceColumn, dayColumn, ...detailColumns]
    : [nameColumn, priceColumn, dayColumn];
  // On a narrow screen the table scrolls sideways; the ticker stays put so
  // every figure keeps its row name in view.
  const isNarrow = useMediaQuery('(max-width: 720px)');
  const sticky = useTableStickyColumns<Row>(
    isNarrow ? {startKeys: ['symbol']} : {},
  );
  return (
    <Table<Row>
      plugins={{sticky}}
      data={quotes.map(quote => ({id: quote.symbol, quote}))}
      columns={columns}
      idKey="id"
      density="compact"
      dividers="rows"
      textOverflow="truncate"
    />
  );
}
