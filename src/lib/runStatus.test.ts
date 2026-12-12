import { describe, expect, it } from 'vitest';
import { canRequestRun, isRunPending, runStatus } from './runStatus';

describe('run status', () => {
  it('follows a queued task, then a running one, then stops', () => {
    const queued = { state: 'Ready', run_requested: true } as const;
    const running = { state: 'Running', run_requested: false } as const;
    const done = { state: 'Done', run_requested: false } as const;
    expect([queued, running, done].map(isRunPending)).toEqual([true, true, false]);
    expect(runStatus(queued)).toContain('Queued');
    expect(runStatus(running)).toContain('Running');
    expect(runStatus(done)).toBe('');
  });

  it('offers a run only where the server accepts one', () => {
    const can = (state: Parameters<typeof canRequestRun>[0]['state']) =>
      canRequestRun({ state, run_requested: false });
    expect(['Backlog', 'Todo', 'Ready', 'Blocked'].every((s) => can(s as never))).toBe(true);
    expect(['Running', 'Done', 'Archived'].some((s) => can(s as never))).toBe(false);
    expect(canRequestRun({ state: 'Ready', run_requested: true })).toBe(false);
  });
});
