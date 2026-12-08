import type {Metadata} from 'next';
import {
  loadAgenda,
  loadExtras,
  loadMail,
  loadMarket,
  loadNews,
} from '@/lib/data';
import {TodayView} from './TodayView';

export const metadata: Metadata = {title: 'Today'};

export default async function TodayPage() {
  const [agenda, mail, market, news, extras] = await Promise.all([
    loadAgenda(),
    loadMail(),
    loadMarket(),
    loadNews(),
    loadExtras(),
  ]);
  return (
    <TodayView
      now={new Date().toISOString()}
      agenda={agenda}
      mail={mail}
      market={market}
      news={news}
      extras={extras}
    />
  );
}
