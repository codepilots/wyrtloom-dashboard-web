import { describe, expect, it } from 'vitest';
import {
  canCancel,
  canContinue,
  canRequestRun,
  hasOpenDependencies,
  isRunPending,
  runStatus,
} from './runStatus';

const idle = { run_requested: false, waiting_for: [], run_when_ready: false };

describe('run status', () => {
  it('follows a queued task, then a running one, then stops', () => {
    const queued = { ...idle, state: 'Ready', run_requested: true } as const;
    const running = { ...idle, state: 'Running' } as const;
    const done = { ...idle, state: 'Done' } as const;
    expect([queued, running, done].map(isRunPending)).toEqual([true, true, false]);
    expect(runStatus(queued)).toContain('Queued');
    expect(runStatus(running)).toContain('Running');
    expect(runStatus(done)).toBe('');
  });

  it('offers a run only where the server accepts one', () => {
    const can = (state: Parameters<typeof canRequestRun>[0]['state']) =>
      canRequestRun({ ...idle, state });
    expect(['Backlog', 'Todo', 'Ready', 'Blocked'].every((s) => can(s as never))).toBe(true);
    expect(['Running', 'Done', 'Archived'].some((s) => can(s as never))).toBe(false);
    expect(canRequestRun({ ...idle, state: 'Ready', run_requested: true })).toBe(false);
  });

  it('follows a card that waits for its parts or its dependencies', () => {
    const split = { ...idle, state: 'Blocked', waiting_for: ['a', 'b'] } as const;
    const armed = { ...idle, state: 'Backlog', run_when_ready: true } as const;
    const fields = [split, armed].map((t) => ({ ...t, waiting_for: [...t.waiting_for] }));
    expect(fields.map(isRunPending)).toEqual([true, true]);
    expect(fields.map(canCancel)).toEqual([true, true]);
    expect(fields.map(canRequestRun)).toEqual([true, false]);
    expect(runStatus(fields[0])).toContain('2 of its cards');
    expect(canCancel({ ...idle, state: 'Blocked' })).toBe(false);
  });

  it('lets a running card be stopped once', () => {
    const running = { ...idle, state: 'Running' } as const;
    expect(canCancel(running)).toBe(true);
    expect(canCancel({ ...running, stopping: true })).toBe(false);
    expect(runStatus({ ...running, stopping: true })).toContain('Stopping');
  });

  it('offers to continue unless an open question does so itself', () => {
    const asks = (can_retry: boolean) => ({
      can_continue: true,
      question: { id: 'q', reason: '?', can_retry, asked_at: '' },
    });
    expect(canContinue({ can_continue: true, question: null })).toBe(true);
    expect(canContinue({ question: null })).toBe(false);
    expect([true, false].map((r) => canContinue(asks(r)))).toEqual([false, true]);
  });

  it('knows whether dependencies are still open', () => {
    const board = [
      { id: 'a', state: 'Done' },
      { id: 'b', state: 'Archived' },
      { id: 'c', state: 'Todo' },
    ] as const;
    const open = (depends_on: string[]) => hasOpenDependencies({ depends_on }, board);
    expect([open([]), open(['a', 'b']), open(['a', 'c']), open(['?'])]).toEqual([
      false,
      false,
      true,
      true,
    ]);
  });
});
