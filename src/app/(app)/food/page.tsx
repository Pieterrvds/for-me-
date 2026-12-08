import type {Metadata} from 'next';
import {loadAgenda, loadHealth} from '@/lib/data';
import {addDays, dayKey} from '@/lib/format';
import {isVisionConfigured} from '@/lib/vision';
import {FoodView} from './FoodView';

export const metadata: Metadata = {title: 'Food'};

export default async function FoodPage() {
  const now = new Date().toISOString();
  const today = dayKey(now);
  // Today first, then the six days before it, for the week chart.
  const days = Array.from({length: 7}, (_, index) => addDays(today, -index));
  const [agenda, health] = await Promise.all([
    loadAgenda(),
    loadHealth(days.join(',')),
  ]);
  return (
    <FoodView
      now={now}
      days={days}
      agenda={agenda}
      health={health}
      hasVision={isVisionConfigured()}
    />
  );
}
