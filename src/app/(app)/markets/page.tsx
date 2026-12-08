import type {Metadata} from 'next';
import {loadExtras, loadMarket} from '@/lib/data';
import {MarketsView} from './MarketsView';

export const metadata: Metadata = {title: 'Markets'};

export default async function MarketsPage() {
  const [market, extras] = await Promise.all([loadMarket(), loadExtras()]);
  return (
    <MarketsView
      now={new Date().toISOString()}
      market={market}
      extras={extras}
    />
  );
}
