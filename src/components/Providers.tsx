'use client';

import NextLink from 'next/link';
import type {ReactNode} from 'react';
import {InternationalizationProvider} from '@astryxdesign/core/i18n';
import {LinkProvider} from '@astryxdesign/core/Link';
import {Theme} from '@astryxdesign/core/theme';
import {defaultThemeSlug, themes} from '@/astryx-themes';
import {LOCALE} from '@/lib/config';

export function Providers({children}: {children: ReactNode}) {
  return (
    <Theme theme={themes[defaultThemeSlug]}>
      {/* Day before month in every date field, as the rest of the app writes them. */}
      <InternationalizationProvider locale={LOCALE}>
        <LinkProvider component={NextLink}>{children}</LinkProvider>
      </InternationalizationProvider>
    </Theme>
  );
}
