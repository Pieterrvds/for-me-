import type {Metadata} from 'next';
import {loadAgenda, loadHealth} from '@/lib/data';
import {dayKey} from '@/lib/format';
import {TrainingView} from './TrainingView';

export const metadata: Metadata = {title: 'Training'};

export default async function TrainingPage() {
  const now = new Date().toISOString();
  const [agenda, health] = await Promise.all([
    loadAgenda(),
    loadHealth(dayKey(now)),
  ]);
  return <TrainingView now={now} agenda={agenda} health={health} />;
}
