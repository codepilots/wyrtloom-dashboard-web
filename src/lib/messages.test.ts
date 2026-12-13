import { describe, expect, it } from 'vitest';
import { choicesOf, kindOf, stateOf } from './messages';

const listen = { topic: 'a.b', version: '1.0', about: '', answers: true, state: 'required', problem: null } as const;
const topic = { topic: 'a.b', version: '1.0', about: '', carries: [], waits_minutes: null, silence_holds: false };

describe('messages', () => {
  it('offers "must answer" only where there is an answer', () => {
    expect(choicesOf(listen).map(([state]) => state)).toEqual(['off', 'on', 'required']);
    expect(choicesOf({ ...listen, answers: false }).map(([state]) => state)).toEqual(['off', 'on']);
    expect(stateOf(listen)).toBe('Must answer');
  });

  it('says what silence means', () => {
    expect(kindOf(topic)).toBe('Announcement');
    expect(kindOf({ ...topic, waits_minutes: 15, silence_holds: true })).toBe(
      'Checkpoint: waits 15 minutes for answers, then holds the work',
    );
    expect(kindOf({ ...topic, waits_minutes: 1 })).toContain('1 minute for answers, then goes on');
  });
});
