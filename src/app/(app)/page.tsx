import type {Metadata} from 'next';
import {
  loadAgenda,
  loadExtras,
  loadHealth,
  loadMarket,
  loadNews,
  loadTasks,
} from '@/lib/data';
import {dayKey} from '@/lib/format';
import {TodayView} from './TodayView';

export const metadata: Metadata = {title: 'Today'};

export default async function TodayPage() {
  const now = new Date().toISOString();
  const [agenda, market, news, extras, health, tasks] = await Promise.all([
    loadAgenda(),
    loadMarket(),
    loadNews(),
    loadExtras(),
    loadHealth(dayKey(now)),
    loadTasks(),
  ]);
  return (
    <TodayView
      now={now}
      agenda={agenda}
      market={market}
      news={news}
      extras={extras}
      health={health}
      tasks={tasks}
    />
  );
}
