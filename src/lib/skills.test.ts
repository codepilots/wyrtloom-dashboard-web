import { describe, expect, it } from 'vitest';
import type { SkillChecks, SkillInfo, SkillVersion } from '../api/types';
import { changedLines, choiceText, choosable, countsText, endingText, fitText, hasOwnSkills, heldAs, needsSecondYes, needText, refusedByCheck, stateText, testText, toggled, yesText } from './skills';

const skill = (more: Partial<SkillInfo>): SkillInfo => ({
  name: 'a',
  description: 'd',
  tokens: 1,
  needs: [],
  current: 'x',
  waiting: null,
  on: true,
  projects: [],
  ...more,
});

describe('skills', () => {
  it('knows what was taken in from the web before', () => {
    const origin = { source: 'hub', id: 'ann/notes', version: '1', address: 'https://hub.example/ann/notes' };
    const held = [skill({ name: 'notes', origin }), skill({ name: 'mine' })];
    expect(heldAs(held, 'hub', 'ann/notes')).toBe('notes');
    expect(heldAs(held, 'hub', 'bob/notes')).toBeNull();
    expect(heldAs(held, 'other', 'ann/notes')).toBeNull();
  });

  it('offers only what a card may be given', () => {
    const all = [
      skill({ name: 'all' }),
      skill({ name: 'off', on: false }),
      skill({ name: 'new', current: null, waiting: 'y' }),
      skill({ name: 'here', projects: ['p'] }),
    ];
    const names = (project: string | null) => choosable(all, project).map((s) => s.name);
    expect(names(null)).toEqual(['all']);
    expect(names('p')).toEqual(['all', 'here']);
    expect(names('q')).toEqual(['all']);
    expect(all.map(stateText)).toEqual(['In use', 'Off', 'Waits for your yes', 'In use']);
    expect(stateText(skill({ waiting: 'y' }))).toContain('new version');
  });

  it('asks twice for what a check or the store found', () => {
    const version = (more: object) => ({ standing: 'waiting', signs: [], reviews: [], ...more }) as unknown as SkillVersion;
    const review = (verdict: string) => ({ reviews: [{ report: { verdict } }] });
    expect(needsSecondYes(version({}))).toBe(false);
    expect(needsSecondYes(version({ reviews: undefined }))).toBe(false);
    expect(needsSecondYes(version(review('unsure')))).toBe(false);
    expect(needsSecondYes(version(review('harmful')))).toBe(true);
    expect(needsSecondYes(version({ signs: [{}] }))).toBe(true);
    expect(needsSecondYes(version({ ...review('harmful'), standing: 'accepted' }))).toBe(false);
  });

  it('points out a newest version that a check refused', () => {
    const v = (checksum: string, standing: string, verdict: string) =>
      ({ checksum, standing, reviews: [{ report: { verdict } }] }) as unknown as SkillVersion;
    const old = v('a', 'accepted', 'fine');
    expect(refusedByCheck([v('b', 'refused', 'harmful'), old], 'a')?.checksum).toBe('b');
    expect(refusedByCheck([v('b', 'refused', 'harmful'), old], 'b')).toBeNull();
    expect(refusedByCheck([v('b', 'refused', 'fine'), old], 'a')).toBeNull();
    expect(refusedByCheck([v('b', 'accepted', 'harmful'), old], 'a')).toBeNull();
  });

  it('says who says yes', () => {
    const checks = (both: boolean, passed: boolean) => ({ without_yes: { new: both, updates: both }, passed }) as SkillChecks;
    expect(yesText(checks(false, true))).toContain('You say yes');
    expect(yesText(checks(true, false))).toContain('has not passed');
    expect(yesText(checks(true, true))).toContain('used at once');
    expect(testText(null)).toContain('Not tested');
    expect(testText({ at: '2026-12-13T1', missed: 1, false_alarms: 3, unanswered: 0, passed: false })).toBe(
      'Did not pass on 2026-12-13: 9 of 10 harmful skills caught, 3 of 10 good ones flagged.',
    );
    expect(stateText(skill({ unseen: true }))).toBe('In use without your yes');
  });

  it('ticks and unticks', () => {
    expect(toggled(null, 'a')).toEqual(['a']);
    expect(toggled(['a'], 'b')).toEqual(['a', 'b']);
    expect(toggled(['a'], 'a')).toBeNull();
  });

  it('tells nobody chose from none', () => {
    expect(choiceText(null)).toContain('may look');
    expect(choiceText([])).toBe('Skills: none');
    expect(choiceText(['a', 'b'])).toBe('Skills: a, b');
    expect(toggled([], 'a')).toEqual(['a']);
  });

  it('says how runs went', () => {
    expect(countsText({ good: 2, mixed: 0, bad: 1, unknown: 0 })).toBe('2 good, 1 bad');
    expect(countsText({ good: 0, mixed: 0, bad: 0, unknown: 0 })).toBe('none yet');
    expect(endingText('merged')).toBe('merged');
    expect(endingText('later')).toBe('later');
  });

  it('tells what is stated from what is only found', () => {
    const shell = { kind: 'shell', which: ['git'], stated: true };
    const found = [shell, { ...shell, stated: false }, { kind: 'secrets', which: [], stated: false }];
    expect(fitText(found)).toBe('Needs commands in a terminal. Seems to need keys or passwords');
    expect(needText(shell)).toBe('commands in a terminal (git)');
    expect(needText({ kind: 'later', which: [], stated: true })).toBe('later');
    expect(fitText([])).toBe('Nothing special');
  });

  it('shows what changed', () => {
    const text = (a: string, b: string) => changedLines(a, b)?.map((l) => l.text);
    expect(text('a\nb\nc', 'a\nx\nc\nd')).toEqual(['  a', '- b', '+ x', '  c', '+ d']);
    expect(text('a', 'a')).toEqual(['  a']);
    expect(changedLines('a\n'.repeat(2000), 'a')).toBeNull();
  });

  it('knows agents with skills of their own', () => {
    const provider = { id: 'h', name: 'hermes', model: 'm', runs_commands: true, own_skills: true };
    expect(hasOwnSkills([provider], 'h')).toBe(true);
    expect(hasOwnSkills([{ ...provider, own_skills: undefined }], 'h')).toBe(false);
    expect(hasOwnSkills([provider], null)).toBe(false);
  });
});
