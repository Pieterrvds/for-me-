import type {Metadata} from 'next';
import {loadTasks} from '@/lib/data';
import {TasksView} from './TasksView';

export const metadata: Metadata = {title: 'Tasks'};

export default async function TasksPage() {
  const tasks = await loadTasks();
  return <TasksView now={new Date().toISOString()} data={tasks} />;
}
