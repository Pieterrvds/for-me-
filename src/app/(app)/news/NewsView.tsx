'use client';

import {useState} from 'react';
import {
  SegmentedControl,
  SegmentedControlItem,
} from '@astryxdesign/core/SegmentedControl';
import {NewsList} from '@/components/NewsList';
import {PageFrame} from '@/components/PageFrame';
import {formatDayShort} from '@/lib/format';
import type {NewsData} from '@/lib/types';

type Filter = 'all' | 'tech' | 'watchlist';

export function NewsView({news}: {news: NewsData}) {
  const [filter, setFilter] = useState<Filter>('all');
  const items =
    filter === 'all'
      ? news.items
      : news.items.filter(item => item.topic === filter);
  const sources = new Set(news.items.map(item => item.source)).size;

  return (
    <PageFrame
      title="News"
      contentWidth={960}
      meta={
        news.mode === 'snapshot'
          ? `Saved copy of ${formatDayShort(news.asOf.slice(0, 10))}, the feeds could not be reached`
          : `${news.items.length} stories from ${sources} sources, refreshed every 15 minutes`
      }
      actions={
        <SegmentedControl
          label="Which stories to show"
          value={filter}
          onChange={value => setFilter(value as Filter)}>
          <SegmentedControlItem value="all" label="All" />
          <SegmentedControlItem value="tech" label="Tech" />
          <SegmentedControlItem value="watchlist" label="Watchlist" />
        </SegmentedControl>
      }>
      <NewsList items={items} />
    </PageFrame>
  );
}
