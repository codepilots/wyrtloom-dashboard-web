// What a task's state says about a requested agent run. The core's worker does
// the running; the dashboard only follows the task.

import type { Task, TaskState } from '../api/types';

type RunFields = Pick<
  Task,
  | 'state'
  | 'run_requested'
  | 'waiting_for'
  | 'run_when_ready'
  | 'waiting_for_files'
  | 'stopping'
>;

const RUNNABLE: readonly TaskState[] = ['Backlog', 'Todo', 'Ready', 'Blocked'];

// Whether the task may change without anyone touching it.
export function isRunPending(task: RunFields): boolean {
  return (
    task.run_requested ||
    task.state === 'Running' ||
    task.waiting_for.length > 0 ||
    task.run_when_ready
  );
}

// Mirrors the server's rule; the server still decides.
export function canRequestRun(task: RunFields): boolean {
  return (
    RUNNABLE.includes(task.state) && !task.run_requested && !task.run_when_ready
  );
}

// Mirrors the server's rule, as above. A running task stops after its current
// model call, so it is enough to ask once.
export function canCancel(task: RunFields): boolean {
  return (
    (task.state === 'Running' && !task.stopping) ||
    task.waiting_for.length > 0 ||
    task.run_when_ready ||
    (task.run_requested && task.state === 'Ready')
  );
}

// The server says whether it could go on. An open question has ways of its own to
// do that, as long as it has tries left.
export function canContinue(
  task: Pick<Task, 'can_continue' | 'question'>,
): boolean {
  return !!task.can_continue && !task.question?.can_retry;
}

export function runStatus(task: RunFields): string {
  if (task.state === 'Running')
    return task.stopping ? 'Stopping after the current model call…' : 'Running…';
  if (task.waiting_for_files)
    return 'Queued, waiting for another card that uses the same files…';
  if (task.run_requested) return 'Queued, waiting for the worker…';
  if (task.run_when_ready) return 'Will run when its dependencies are done.';
  const n = task.waiting_for.length;
  if (n > 0) return `Waiting for ${n} of its cards to finish…`;
  return '';
}

// Whether a run has to wait for other cards first. A dependency that is not on
// the board we have counts as unfinished; the server runs the task at once if
// there is nothing to wait for.
export function hasOpenDependencies(
  task: Pick<Task, 'depends_on'>,
  board: readonly Pick<Task, 'id' | 'state'>[],
): boolean {
  return task.depends_on.some((id) => {
    const state = board.find((t) => t.id === id)?.state;
    return state !== 'Done' && state !== 'Archived';
  });
}
