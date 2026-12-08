'use client';

import {Padlock, Plug} from '@lucasmarkes/hairline/react';
import {Button} from '@astryxdesign/core/Button';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import type {PersonalState} from '@/lib/types';

const COPY: Record<
  'calendar' | 'mail',
  Record<'disconnected' | 'locked' | 'error', {title: string; description: string}>
> = {
  calendar: {
    disconnected: {
      title: 'Google Calendar is not connected',
      description:
        'Add a Google refresh token to the environment and your week appears here',
    },
    locked: {
      title: 'Your agenda is held back',
      description:
        'This deployment has no password, so calendar events are not sent to it. Set APP_PASSWORD to show them.',
    },
    error: {
      title: 'Google Calendar did not answer',
      description: 'The last request failed. Reload to try again.',
    },
  },
  mail: {
    disconnected: {
      title: 'Gmail is not connected',
      description:
        'Add a Google refresh token to the environment and the last week of your inbox appears here',
    },
    locked: {
      title: 'Your inbox is held back',
      description:
        'This deployment has no password, so mail is not sent to it. Set APP_PASSWORD to show it.',
    },
    error: {
      title: 'Gmail did not answer',
      description: 'The last request failed. Reload to try again.',
    },
  },
};

/** What a page shows in place of personal data it cannot or may not load. */
export function ConnectState({
  source,
  state,
  detail,
  isCompact = false,
}: {
  source: 'calendar' | 'mail';
  state: Extract<PersonalState, 'disconnected' | 'locked' | 'error'>;
  detail?: string;
  isCompact?: boolean;
}) {
  const copy = COPY[source][state];
  const figure = isCompact ? undefined : state === 'locked' ? (
    <Padlock className="hairline-slot" />
  ) : state === 'disconnected' ? (
    <Plug className="hairline-slot" />
  ) : undefined;

  return (
    <EmptyState
      isCompact={isCompact}
      icon={figure}
      title={copy.title}
      description={state === 'error' && detail ? detail : copy.description}
      actions={
        state === 'error' ? undefined : (
          <Button label="Open settings" href="/settings" variant="secondary" />
        )
      }
    />
  );
}
