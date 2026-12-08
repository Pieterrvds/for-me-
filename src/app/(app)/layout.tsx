import {Shell} from '@/components/Shell';
import {loadMail} from '@/lib/data';

// Every page here shows the current day and, when connected, private data:
// render per request, never at build time.
export const dynamic = 'force-dynamic';

export default async function AppLayout({children}: LayoutProps<'/'>) {
  const mail = await loadMail();
  return <Shell unreadCount={mail.unreadCount}>{children}</Shell>;
}
