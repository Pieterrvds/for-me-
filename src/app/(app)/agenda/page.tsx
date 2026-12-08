import type {Metadata} from 'next';
import {loadAgenda, loadExtras} from '@/lib/data';
import {AgendaView} from './AgendaView';

export const metadata: Metadata = {title: 'Agenda'};

export default async function AgendaPage() {
  const [agenda, extras] = await Promise.all([loadAgenda(), loadExtras()]);
  return (
    <AgendaView
      now={new Date().toISOString()}
      agenda={agenda}
      forecast={extras.weather?.days ?? []}
    />
  );
}
