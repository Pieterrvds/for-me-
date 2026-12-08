'use client';

import {VStack} from '@astryxdesign/core/Stack';
import {Text} from '@astryxdesign/core/Text';
import {PageFrame} from '@/components/PageFrame';
import {StoreState} from '@/components/StoreState';
import {TaskChecklist} from '@/components/TaskChecklist';
import {dayKey} from '@/lib/format';
import type {TasksData} from '@/lib/types';

/** One line on where the tasks live, so nobody wonders whether Google has them. */
export function tasksSourceNote(data: TasksData): string {
  if (data.state === 'google') {
    return 'Kept in Google Tasks: what you tick here is ticked in Google Calendar, and the other way round';
  }
  if (data.notice === 'scope') {
    return 'Kept in Daybook for now. Run npm run google:auth again to grant Google Tasks; these move there by themselves';
  }
  if (data.notice === 'disabled') {
    return 'Kept in Daybook for now. Switch on the Google Tasks API in your Google Cloud project; these move there by themselves';
  }
  return 'Kept in Daybook for now. Once Google is connected they move to Google Tasks by themselves';
}

export function TasksView({now, data}: {now: string; data: TasksData}) {
  const today = dayKey(now);
  if (data.state === 'locked' || data.state === 'nostore') {
    return (
      <PageFrame title="Tasks">
        <StoreState state={data.state} subject="tasks" />
      </PageFrame>
    );
  }
  const open = data.tasks.filter(task => !task.isDone);
  const late = open.filter(task => task.due && task.due < today).length;
  const dueToday = open.filter(task => task.due === today).length;
  const meta =
    data.state === 'error'
      ? 'Google Tasks could not be read'
      : [
          `${open.length} open`,
          dueToday > 0 ? `${dueToday} due today` : null,
          late > 0 ? `${late} overdue` : null,
        ]
          .filter(Boolean)
          .join(', ');

  return (
    <PageFrame title="Tasks" meta={meta} contentWidth={760}>
      {data.state === 'error' ? (
        <Text color="secondary">{data.detail ?? 'The last request to Google failed'}</Text>
      ) : (
        <VStack gap={6}>
          <TaskChecklist data={data} today={today} />
          <Text type="supporting" color="secondary">
            {tasksSourceNote(data)}
          </Text>
        </VStack>
      )}
    </PageFrame>
  );
}
