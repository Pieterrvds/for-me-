'use client';

import {Button} from '@astryxdesign/core/Button';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Padlock, Plug} from '@lucasmarkes/hairline/react';
import type {HealthState} from '@/lib/types';

/** Shown where profile, meals or tasks would be, when they cannot be kept yet. */
export function StoreState({
  state,
  subject = 'health',
  isCompact = false,
}: {
  state: Exclude<HealthState, 'ready'>;
  /** What would have been kept here. */
  subject?: 'health' | 'tasks';
  isCompact?: boolean;
}) {
  const isTasks = subject === 'tasks';
  const isLocked = state === 'locked';
  const Figure = isLocked ? Padlock : Plug;
  return (
    <EmptyState
      isCompact={isCompact}
      icon={isCompact ? undefined : <Figure className="hairline-slot" />}
      title={
        isLocked
          ? 'Locked until a password is set'
          : isTasks
            ? 'Nowhere to keep your tasks yet'
            : 'Nowhere to keep your numbers yet'
      }
      description={
        isLocked
          ? isTasks
            ? 'This deployment has no password, so tasks are not stored or shown. Set APP_PASSWORD first'
            : 'This deployment has no password, so weight and meals are not stored or shown. Set APP_PASSWORD first'
          : isTasks
            ? 'Connect Google or a data store in the settings and the checklist appears here'
            : 'Connect a data store in the settings and your profile and meals are kept between visits'
      }
      actions={<Button label="Open settings" href="/settings" variant="secondary" />}
    />
  );
}
