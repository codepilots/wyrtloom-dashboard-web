import { describe, expect, it } from 'vitest';
import { changesOf, controlOf, fieldsOf, shown } from './settings';

describe('settings', () => {
  it('follows the order of the plugin, and forgets none', () => {
    const schema = {
      properties: { a: { type: 'string' }, b: { type: 'string' }, c: { type: 'string' } },
      'x-order': ['c', 'gone', 'a'],
    };
    expect(fieldsOf(schema).map((f) => f.key)).toEqual(['c', 'a', 'b']);
    expect(fieldsOf({})).toEqual([]);
  });

  it('only shows what it may not or cannot change', () => {
    expect(controlOf({ type: 'boolean' })).toBe('switch');
    expect(controlOf({ type: 'string', enum: ['a'] })).toBe('choice');
    expect(controlOf({ type: 'string', readOnly: true })).toBe('shown');
    expect(controlOf({ type: 'boolean', readOnly: true, 'x-secret': 'KEY' })).toBe('secret');
    expect(controlOf({ type: 'object' })).toBe('shown');
  });

  it('sends only what changed', () => {
    const before = { on: false, most: 3, lines: ['a'] };
    expect(changesOf(before, { on: true, most: 3, lines: ['a'] })).toEqual({ on: true });
    expect(changesOf(before, { ...before, lines: [] })).toEqual({ lines: [] });
  });

  it('puts values in words', () => {
    expect([true, [], ['a', 'b'], '', 7].map(shown)).toEqual(['Yes', 'None', 'a, b', 'Not set', '7']);
  });
});
