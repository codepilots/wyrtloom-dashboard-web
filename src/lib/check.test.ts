import { describe, expect, it } from 'vitest';
import type { Answered, Check, Measured } from '../api/types';
import { findings, holds, numbers, placeText, shown } from './check';

const measured: Measured = {
  tools: ['pytest 9'],
  passed: 3,
  failed: [],
  skipped: [],
  passed_before: 2,
  lost: [],
  unsteady: [],
  new_tests: 1,
  new_tests_need_change: 1,
  unchecked: [],
  lines: 4,
  lines_run: 3,
  not_run: [{ path: 'a.py', first: 4, last: 4 }],
  branches: [],
  faults: 5,
  caught: 3,
  missed: [
    { path: 'a.py', line: 2, was: 'x > 1', now: 'x >= 1' },
    { path: 'a.py', line: 2, was: '1', now: '2' },
  ],
  faults_left_out: 0,
  coverage: 80,
  coverage_before: null,
  risky: [],
  warnings: [],
  seconds: 2,
};

const check: Check = {
  commit: 'c',
  base: 'b',
  verdict: 'Weak',
  reasons: [],
  measured,
  unmeasured: [],
  inspected: [],
  uninspected: [],
  uninspected_why: null,
  explained: [],
  at: '2026-12-12T00:00:00Z',
};

const inspected = (danger: 'none' | 'possible' | 'clear') => ({
  place: { path: 'a.py', first: 4, last: 5 },
  does: 'Sends.',
  needed: 'no' as const,
  danger,
  why: 'Leaks.',
});

describe('check', () => {
  it('asks twice for what fails, was not checked or could do harm', () => {
    expect(holds(undefined).length > 0).toBe(false);
    expect(holds(check).length > 0).toBe(false);
    expect(holds({ ...check, verdict: 'Failing' }).length > 0).toBe(true);
    expect(holds({ ...check, verdict: 'NotChecked' }).length > 0).toBe(true);
    expect(holds({ ...check, inspected: [inspected('possible')] }).length > 0).toBe(true);
    const asked = { ...inspected('possible'), needed: 'yes' as const };
    expect(holds({ ...check, inspected: [asked] }).length > 0).toBe(false);
    expect(holds({ ...check, inspected: [inspected('none')] }).length > 0).toBe(false);
    expect(holds({ ...check, inspected: [inspected('clear')] }).length > 0).toBe(true);
  });

  it('shows one fault for each line, and none that is explained', () => {
    const titles = (c: Check) => findings(c).map((s) => s.title);
    const faults = findings(check).find((s) => s.title.startsWith('Faults'));
    expect(faults?.items).toEqual(['a.py:2 x > 1 → x >= 1']);
    const explained = [{ path: 'a.py', line: 2, why: 'same', text: 't' }];
    expect(titles({ ...check, explained })).toEqual([
      'Changed code that no test runs',
      'Explained by the agent',
    ]);
  });

  it('puts harm first', () => {
    const first = findings({ ...check, inspected: [inspected('clear')] })[0];
    expect(first).toMatchObject({ alarm: true, items: ['a.py:4-5: Sends. Leaks.'] });
  });

  it('gives numbers only for what was measured', () => {
    expect(numbers({ ...check, measured: null })).toEqual([]);
    expect(numbers(check)).toContainEqual(['Planted faults caught', '3 of 5']);
    expect(numbers(check)).toContainEqual(['Project covered by tests', '80%']);
    expect(placeText({ path: 'a', first: 1, last: 1 })).toBe('a:1');
  });
});

describe('plugin answers', () => {
  const answer = (stand: Answered['stand'], required = false): Answered => ({
    listener: stand,
    stand,
    reason: 'r',
    advice: '',
    required,
  });

  it('hold work if one objects, or is missing and needed', () => {
    expect(holds(null, [answer('pass'), answer('concern'), answer('missing')])).toEqual([]);
    expect(holds(null, [answer('object'), answer('missing', true)])).toEqual([
      'object objects.',
      'missing gave no answer, and it is needed.',
    ]);
    expect(holds({ ...check, verdict: 'NotChecked', optional: true })).toEqual([]);
    expect(holds({ ...check, verdict: 'Failing', optional: true })).toHaveLength(1);
  });

  it('are shown with the gravest first, without those that have nothing to say', () => {
    const all = [answer('pass'), answer('notmine'), answer('concern'), answer('object')];
    expect(shown(all).map(([, label]) => label)).toEqual(['Objects', 'Concern', 'Fine']);
    expect(shown(undefined)).toEqual([]);
  });
});
