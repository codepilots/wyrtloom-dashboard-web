import { describe, expect, it } from 'vitest';
import type { SkillInfo } from '../api/types';
import { changedLines, choiceText, choosable, countsText, endingText, fitText, hasOwnSkills, needText, stateText, toggled } from './skills';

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
