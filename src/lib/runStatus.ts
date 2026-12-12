// What a task's state says about a requested agent run. The core's worker does
// the running; the dashboard only follows the task.

import type { Task, TaskState } from '../api/types';

type RunFields = Pick<Task, 'state' | 'run_requested'>;

const RUNNABLE: readonly TaskState[] = ['Backlog', 'Todo', 'Ready', 'Blocked'];

export function isRunPending(task: RunFields): boolean {
  return task.run_requested || task.state === 'Running';
}

// Mirrors the server's rule; the server still decides.
export function canRequestRun(task: RunFields): boolean {
  return RUNNABLE.includes(task.state) && !task.run_requested;
}

export function runStatus(task: RunFields): string {
  if (task.state === 'Running') return 'Running…';
  if (task.run_requested) return 'Queued, waiting for the worker…';
  return '';
}
