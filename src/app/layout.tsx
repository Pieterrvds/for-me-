import type {Metadata, Viewport} from 'next';
import {APP_NAME} from '@/lib/config';
import {Providers} from '@/components/Providers';
import './globals.css';

export const metadata: Metadata = {
  title: {default: APP_NAME, template: `%s · ${APP_NAME}`},
  description: 'Agenda, tasks, training, food, watchlist and tech news for the day',
  appleWebApp: {capable: true, title: APP_NAME, statusBarStyle: 'default'},
  // A personal page has no business in a search index.
  robots: {index: false, follow: false},
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({children}: LayoutProps<'/'>) {
  return (
    <html lang="en">
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
