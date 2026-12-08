'use client';

import {useOptimistic, useRef, useState, useTransition} from 'react';
import {Button} from '@astryxdesign/core/Button';
import {CheckboxInput} from '@astryxdesign/core/CheckboxInput';
import {DateInput} from '@astryxdesign/core/DateInput';
import type {DateInputProps} from '@astryxdesign/core/DateInput';
import {List, ListItem} from '@astryxdesign/core/List';
import {Selector} from '@astryxdesign/core/Selector';
import {HStack, VStack} from '@astryxdesign/core/Stack';
import {Text} from '@astryxdesign/core/Text';
import {TextInput} from '@astryxdesign/core/TextInput';
import {
  addTaskAction,
  removeTaskAction,
  toggleTaskAction,
} from '@/app/(app)/task-actions';
import {formatDayShort, relativeDayLabel} from '@/lib/format';
import type {TaskItem, TaskList, TasksData} from '@/lib/types';

type Change =
  | {type: 'add'; task: TaskItem}
  | {type: 'toggle'; id: string; isDone: boolean}
  | {type: 'remove'; id: string};

function applyChange(tasks: TaskItem[], change: Change): TaskItem[] {
  switch (change.type) {
    case 'add':
      return [...tasks, change.task];
    case 'toggle':
      return tasks.map(task =>
        task.id === change.id
          ? {
              ...task,
              isDone: change.isDone,
              completedAt: change.isDone ? new Date().toISOString() : undefined,
            }
          : task,
      );
    case 'remove':
      return tasks.filter(task => task.id !== change.id);
  }
}

export interface TaskGroup {
  title: string;
  tasks: TaskItem[];
}

/** Open tasks by how soon they are due, then what was finished lately. */
export function groupTasks(tasks: TaskItem[], today: string): TaskGroup[] {
  const open = tasks.filter(task => !task.isDone);
  return [
    {title: 'Overdue', tasks: open.filter(task => task.due && task.due < today)},
    {title: 'Today', tasks: open.filter(task => task.due === today)},
    {title: 'Coming up', tasks: open.filter(task => task.due && task.due > today)},
    {title: 'No date', tasks: open.filter(task => !task.due)},
    {title: 'Done, last seven days', tasks: tasks.filter(task => task.isDone)},
  ].filter(group => group.tasks.length > 0);
}

function dueLabel(task: TaskItem, today: string): string | null {
  if (!task.due) return null;
  if (task.due < today) return `Was due ${formatDayShort(task.due)}`;
  const label = relativeDayLabel(task.due, today);
  return label === 'Today' || label === 'Tomorrow' ? label : formatDayShort(task.due);
}

function TaskRow({
  task,
  today,
  listTitle,
  onToggle,
  onRemove,
}: {
  task: TaskItem;
  today: string;
  /** Shown when there is more than one list to tell apart. */
  listTitle?: string;
  onToggle: (task: TaskItem, isDone: boolean) => void;
  onRemove?: (task: TaskItem) => void;
}) {
  const checkbox = useRef<HTMLInputElement>(null);
  const detail = [task.isDone ? null : dueLabel(task, today), listTitle, task.notes]
    .filter(Boolean)
    .join(' · ');
  return (
    <ListItem
      interactiveRef={checkbox}
      startContent={
        <CheckboxInput
          ref={checkbox}
          label={task.isDone ? `Reopen: ${task.title}` : `Done: ${task.title}`}
          isLabelHidden
          value={task.isDone}
          onChange={checked => onToggle(task, checked)}
        />
      }
      label={
        <Text color={task.isDone ? 'secondary' : 'primary'} hasStrikethrough={task.isDone}>
          {task.title}
        </Text>
      }
      description={detail || undefined}
      endContent={
        onRemove ? (
          <Button
            label="Remove"
            variant="ghost"
            size="sm"
            clickAction={() => onRemove(task)}
          />
        ) : undefined
      }
    />
  );
}

/**
 * The checklist: a line to add a task, rows to tick off. Changes show at
 * once and are written through to Google Tasks (or Daybook's own store)
 * behind them; a refusal puts the row back and says why.
 */
export function TaskChecklist({
  data,
  today,
  isBrief = false,
}: {
  data: TasksData;
  today: string;
  /** The short form on the Today page: what is due, no dates to pick. */
  isBrief?: boolean;
}) {
  const [tasks, change] = useOptimistic(data.tasks, applyChange);
  const [, startTransition] = useTransition();
  const [title, setTitle] = useState('');
  const [due, setDue] = useState<DateInputProps['value']>(undefined);
  const [listId, setListId] = useState(data.lists[0]?.id ?? '');
  const [message, setMessage] = useState<string | null>(null);
  const hasLists = data.lists.length > 1;
  const listTitle = (task: TaskItem) =>
    hasLists ? data.lists.find((list: TaskList) => list.id === task.listId)?.title : undefined;

  const run = (step: Change, work: () => Promise<{ok: boolean; message?: string}>) => {
    setMessage(null);
    startTransition(async () => {
      change(step);
      const result = await work();
      if (!result.ok) setMessage(result.message ?? 'That did not save. Try again');
    });
  };

  const add = () => {
    const text = title.trim();
    if (!text || !listId) return;
    setTitle('');
    setDue(undefined);
    run(
      {
        type: 'add',
        task: {
          id: `pending-${Date.now()}`,
          listId,
          title: text,
          due,
          isDone: false,
          updatedAt: new Date().toISOString(),
        },
      },
      () => addTaskAction({title: text, due, listId}),
    );
  };
  const toggle = (task: TaskItem, isDone: boolean) =>
    run({type: 'toggle', id: task.id, isDone}, () =>
      toggleTaskAction(task.listId, task.id, isDone),
    );
  const remove = (task: TaskItem) =>
    run({type: 'remove', id: task.id}, () => removeTaskAction(task.listId, task.id));

  const groups = groupTasks(tasks, today);
  // On Today: what is late or due, topped up with undated ones.
  const brief = [
    ...tasks.filter(task => !task.isDone && task.due && task.due <= today),
    ...tasks.filter(task => !task.isDone && !task.due),
  ].slice(0, 6);
  const openCount = tasks.filter(task => !task.isDone).length;

  return (
    <VStack gap={isBrief ? 3 : 6}>
      <VStack gap={2}>
        <HStack gap={3} vAlign="start" wrap="wrap">
          <TextInput
            label="New task"
            isLabelHidden
            placeholder="Add a task"
            value={title}
            width={isBrief ? '100%' : 320}
            onChange={setTitle}
            onEnter={add}
          />
          {isBrief ? null : (
            <DateInput
              label="Due"
              isLabelHidden
              placeholder="Due date, optional"
              value={due}
              min={today as DateInputProps['min']}
              weekStartsOn="mon"
              hasClear
              onChange={setDue}
            />
          )}
          {isBrief || !hasLists ? null : (
            <Selector
              label="List"
              isLabelHidden
              value={listId}
              options={data.lists.map(list => ({value: list.id, label: list.title}))}
              onChange={value => value && setListId(value)}
            />
          )}
          {isBrief ? null : (
            <Button
              label="Add"
              variant="primary"
              isDisabled={title.trim().length === 0}
              clickAction={add}
            />
          )}
        </HStack>
        {message ? <Text type="supporting">{message}</Text> : null}
      </VStack>

      {isBrief ? (
        brief.length === 0 ? (
          <Text color="secondary">
            {openCount === 0 ? 'Nothing open' : `Nothing due. ${openCount} open with a later date`}
          </Text>
        ) : (
          <List hasDividers edge="flush">
            {brief.map(task => (
              <TaskRow
                key={task.id}
                task={task}
                today={today}
                listTitle={listTitle(task)}
                onToggle={toggle}
              />
            ))}
          </List>
        )
      ) : groups.length === 0 ? (
        <Text color="secondary">Nothing open. Type above and press Enter</Text>
      ) : (
        groups.map(group => (
          <VStack key={group.title} gap={2}>
            <Text weight="medium">{group.title}</Text>
            <List hasDividers edge="flush">
              {group.tasks.map(task => (
                <TaskRow
                  key={task.id}
                  task={task}
                  today={today}
                  listTitle={listTitle(task)}
                  onToggle={toggle}
                  onRemove={remove}
                />
              ))}
            </List>
          </VStack>
        ))
      )}
    </VStack>
  );
}
