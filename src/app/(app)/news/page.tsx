import type {Metadata} from 'next';
import {loadNews} from '@/lib/data';
import {NewsView} from './NewsView';

export const metadata: Metadata = {title: 'News'};

export default async function NewsPage() {
  return <NewsView news={await loadNews()} />;
}
