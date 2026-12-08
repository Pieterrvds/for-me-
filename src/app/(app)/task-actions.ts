'use server';

import {revalidatePath} from 'next/cache';
import {createTask, deleteTask, setTaskDone} from '@/lib/tasks';
import type {TaskItem} from '@/lib/types';

// Server actions behind the checklist. Each returns a plain result; when
// Google Tasks is the store, the change is in Google before this returns.

type Result<T = undefined> = {ok: true; value: T} | {ok: false; message: string};

function refresh(): void {
  revalidatePath('/');
  revalidatePath('/tasks');
}

async function attempt<T>(work: () => Promise<T>): Promise<Result<T>> {
  try {
    const value = await work();
    refresh();
    return {ok: true, value};
  } catch (error) {
    return {ok: false, message: (error as Error).message};
  }
}

export async function addTaskAction(input: {
  title: string;
  due?: string;
  listId: string;
}): Promise<Result<TaskItem>> {
  return attempt(() => createTask(input));
}

export async function toggleTaskAction(
  listId: string,
  id: string,
  isDone: boolean,
): Promise<Result> {
  return attempt(async () => {
    await setTaskDone(listId, id, isDone);
    return undefined;
  });
}

export async function removeTaskAction(listId: string, id: string): Promise<Result> {
  return attempt(async () => {
    await deleteTask(listId, id);
    return undefined;
  });
}
