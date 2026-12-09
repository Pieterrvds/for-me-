import {Shell} from '@/components/Shell';

// Every page here shows the current day and, when connected, private data:
// render per request, never at build time.
export const dynamic = 'force-dynamic';

export default function AppLayout({children}: LayoutProps<'/'>) {
  return <Shell>{children}</Shell>;
}
