import type {Metadata} from 'next';
import {loadMail} from '@/lib/data';
import {MailView} from './MailView';

export const metadata: Metadata = {title: 'Mail'};

export default async function MailPage() {
  return <MailView mail={await loadMail()} />;
}
