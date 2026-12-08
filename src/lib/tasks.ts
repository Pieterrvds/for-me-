import 'server-only';
import {personalDataAllowed} from './auth';
import {GoogleError, googleRequest, isGoogleConfigured} from './google';
import {storeGet, storeKind, storeSet, storeUpdate} from './store';
import type {TaskItem, TaskList, TasksData} from './types';

// The checklist has no copy of its own when Google is connected: it reads
// and writes Google Tasks directly, so a task added or ticked here shows up
// in Google Calendar and the Tasks app, and the other way round, without a
// sync step that could drift. Until Google Tasks is granted, tasks live in
// Daybook's private store; they move to Google the first time it answers.

const TASKS_API = 'https://tasks.googleapis.com/tasks/v1';
const LOCAL_LIST: TaskList = {id: 'local', title: 'Daybook'};
const LOCAL_KEY = 'tasks';
/** How long a finished task stays visible under "Done". */
const DONE_DAYS = 7;

interface GoogleTask {
  id: string;
  title?: string;
  notes?: string;
  status?: 'needsAction' | 'completed';
  due?: string;
  completed?: string;
  updated?: string;
  deleted?: boolean;
  selfLink?: string;
}

function toTask(task: GoogleTask, listId: string): TaskItem | null {
  const title = task.title?.trim();
  // Google keeps an empty row for a task someone started typing and left.
  if (!title || task.deleted) return null;
  return {
    id: task.id,
    listId,
    title,
    notes: task.notes?.trim() || undefined,
    due: task.due?.slice(0, 10),
    isDone: task.status === 'completed',
    completedAt: task.completed,
    updatedAt: task.updated ?? new Date().toISOString(),
  };
}

/** Open tasks first, the soonest due on top; finished ones last, newest first. */
function inOrder(tasks: TaskItem[]): TaskItem[] {
  return [...tasks].sort((a, b) => {
    if (a.isDone !== b.isDone) return a.isDone ? 1 : -1;
    if (a.isDone) return (b.completedAt ?? '').localeCompare(a.completedAt ?? '');
    if (a.due !== b.due) return (a.due ?? '9999').localeCompare(b.due ?? '9999');
    return a.updatedAt.localeCompare(b.updatedAt);
  });
}

const doneCutoff = () => new Date(Date.now() - DONE_DAYS * 86_400_000).toISOString();
const listUrl = (listId: string) => `${TASKS_API}/lists/${encodeURIComponent(listId)}/tasks`;
const taskUrl = (listId: string, id: string) =>
  `${listUrl(listId)}/${encodeURIComponent(id)}`;

function withinDoneWindow(tasks: TaskItem[]): TaskItem[] {
  const cutoff = doneCutoff();
  return tasks.filter(task => !task.isDone || (task.completedAt ?? '') >= cutoff);
}

async function localTasks(): Promise<TaskItem[]> {
  return (await storeGet<TaskItem[]>(LOCAL_KEY)) ?? [];
}

async function readLocal(extra: Partial<TasksData> = {}): Promise<TasksData> {
  if (!storeKind()) return {state: 'nostore', lists: [], tasks: [], ...extra};
  return {
    state: 'local',
    lists: [LOCAL_LIST],
    tasks: inOrder(withinDoneWindow(await localTasks())),
    ...extra,
  };
}

/** Open tasks written before Google Tasks was connected move there, once. */
async function adoptLocalTasks(listId: string): Promise<void> {
  if (!storeKind()) return;
  const kept = await localTasks();
  const open = kept.filter(task => !task.isDone);
  if (open.length === 0) return;
  for (const task of open) {
    await googleRequest<GoogleTask>(listUrl(listId), {
      method: 'POST',
      body: {title: task.title, notes: task.notes, due: dueStamp(task.due)},
    });
    // Remove each one as it lands, so a failure half-way never doubles a task.
    await storeUpdate<TaskItem[]>(LOCAL_KEY, [], tasks =>
      tasks.filter(entry => entry.id !== task.id),
    );
  }
}

/** Google stores the due date as midnight UTC of that day. */
function dueStamp(due: string | undefined): string | undefined {
  return due ? `${due}T00:00:00.000Z` : undefined;
}

async function readGoogle(): Promise<TasksData> {
  const listing = await googleRequest<{items?: {id: string; title?: string}[]}>(
    `${TASKS_API}/users/@me/lists?maxResults=20`,
  );
  const lists: TaskList[] = (listing.items ?? []).map(list => ({
    id: list.id,
    title: list.title?.trim() || 'Tasks',
  }));
  if (lists.length > 0) await adoptLocalTasks(lists[0].id);

  // Two reads per list: everything still open, and what was finished lately.
  // A task ticked off in Google is hidden there, hence showHidden.
  const done = new URLSearchParams({
    showCompleted: 'true',
    showHidden: 'true',
    completedMin: doneCutoff(),
    maxResults: '50',
  });
  const perList = await Promise.all(
    lists.map(async list => {
      const [open, finished] = await Promise.all([
        googleRequest<{items?: GoogleTask[]}>(
          `${listUrl(list.id)}?showCompleted=false&maxResults=100`,
        ),
        googleRequest<{items?: GoogleTask[]}>(`${listUrl(list.id)}?${done}`),
      ]);
      const seen = new Set<string>();
      return [
        ...(open.items ?? []),
        ...(finished.items ?? []).filter(task => task.status === 'completed'),
      ]
        .filter(task => !seen.has(task.id) && seen.add(task.id))
        .map(task => toTask(task, list.id));
    }),
  );
  return {
    state: 'google',
    lists,
    tasks: inOrder(perList.flat().filter((task): task is TaskItem => task !== null)),
  };
}

export async function getTasks(): Promise<TasksData> {
  if (!personalDataAllowed()) return {state: 'locked', lists: [], tasks: []};
  if (!isGoogleConfigured()) return readLocal();
  try {
    return await readGoogle();
  } catch (error) {
    // A refresh token from before tasks existed here lacks the scope, and a
    // Cloud project may not have the Tasks API switched on. Neither should
    // take the checklist away: keep it in Daybook and say what is missing.
    if (error instanceof GoogleError && error.status === 403) {
      return readLocal({
        notice: error.reason === 'ACCESS_TOKEN_SCOPE_INSUFFICIENT' ? 'scope' : 'disabled',
      });
    }
    return {state: 'error', lists: [], tasks: [], detail: (error as Error).message};
  }
}

function requireAllowed(): void {
  if (!personalDataAllowed()) throw new Error('Set APP_PASSWORD before saving personal data');
}

const isLocal = (listId: string) => listId === LOCAL_LIST.id;

function cleanDue(due: string | undefined): string | undefined {
  return due && /^\d{4}-\d{2}-\d{2}$/.test(due) ? due : undefined;
}

export async function createTask(input: {
  title: string;
  due?: string;
  listId: string;
}): Promise<TaskItem> {
  requireAllowed();
  const title = input.title.trim().slice(0, 300);
  if (!title) throw new Error('A task needs a few words');
  const due = cleanDue(input.due);

  if (isLocal(input.listId)) {
    const task: TaskItem = {
      id: crypto.randomUUID(),
      listId: LOCAL_LIST.id,
      title,
      due,
      isDone: false,
      updatedAt: new Date().toISOString(),
    };
    await storeUpdate<TaskItem[]>(LOCAL_KEY, [], tasks => [
      ...withinDoneWindow(tasks),
      task,
    ]);
    return task;
  }
  const created = await googleRequest<GoogleTask>(listUrl(input.listId), {
    method: 'POST',
    body: {title, due: dueStamp(due)},
  });
  const task = toTask(created, input.listId);
  if (!task) throw new Error('Google did not return the task it created');
  return task;
}

export async function setTaskDone(listId: string, id: string, isDone: boolean): Promise<void> {
  requireAllowed();
  if (isLocal(listId)) {
    const now = new Date().toISOString();
    await storeUpdate<TaskItem[]>(LOCAL_KEY, [], tasks =>
      tasks.map(task =>
        task.id === id
          ? {...task, isDone, completedAt: isDone ? now : undefined, updatedAt: now}
          : task,
      ),
    );
    return;
  }
  await googleRequest<GoogleTask>(taskUrl(listId, id), {
    method: 'PATCH',
    // Reopening has to clear the completion time as well as the status.
    body: isDone ? {status: 'completed'} : {status: 'needsAction', completed: null},
  });
}

export async function deleteTask(listId: string, id: string): Promise<void> {
  requireAllowed();
  if (isLocal(listId)) {
    await storeSet(
      LOCAL_KEY,
      (await localTasks()).filter(task => task.id !== id),
    );
    return;
  }
  await googleRequest<null>(taskUrl(listId, id), {method: 'DELETE'});
}
