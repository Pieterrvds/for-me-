import type {MetadataRoute} from 'next';
import {APP_NAME} from '@/lib/config';

// Lets a phone add Daybook to its home screen as an app. On an iPhone that
// is also what unlocks notifications: Safari only allows them for a site
// that has been added to the Home Screen.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: APP_NAME,
    short_name: APP_NAME,
    description: 'Agenda, tasks, training, food, watchlist and tech news for the day',
    start_url: '/',
    display: 'standalone',
    background_color: '#ffffff',
    theme_color: '#ffffff',
    icons: [
      {src: '/icon-192.png', sizes: '192x192', type: 'image/png'},
      {src: '/icon-512.png', sizes: '512x512', type: 'image/png'},
      {src: '/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable'},
    ],
  };
}
