import { describe, expect, it } from 'vitest';
import type { Offer } from '../api/types';
import { firstChoice, idForModel, nameFor, sortOffers, startingWith } from './projects';

const offer = (plugin: string, fit: Offer['fit']): Offer => ({
  plugin,
  title: plugin,
  fit,
  says: '',
  will: [],
  settings: { base: 'dev' },
  schema: {
    properties: {
      base: { type: 'string', default: 'main' },
      days: { type: 'integer', default: 30 },
      other: { type: 'string' },
    },
  },
});

describe('projects', () => {
  it('suggests a name that the server takes', () => {
    expect(nameFor('/home/you/my-app/')).toBe('my-app');
    expect(nameFor('/home/you/My notes (old)')).toBe('My-notes-old');
    expect(nameFor('https://example.com/a/b.git')).toBe('b');
    expect(nameFor('/home/you/.hidden')).toBe('hidden');
    expect(nameFor('/')).toBe('');
  });

  it('suggests what cards can call a model', () => {
    expect(idForModel('upstage/solar-mini-4-5:free')).toBe('solar-mini-4-5-free');
    expect(idForModel('llama3.2:3b')).toBe('llama3.2-3b');
    expect(idForModel('x'.repeat(99))).toHaveLength(40);
  });

  it('keeps the order of the server and sets apart what does not fit', () => {
    const { usable, others } = sortOffers([offer('a', 'best'), offer('b', 'possible'), offer('c', 'no')]);
    expect(usable.map((o) => o.plugin)).toEqual(['a', 'b']);
    expect(others.map((o) => o.plugin)).toEqual(['c']);
  });

  it('selects the best offer, and none if two fit equally well', () => {
    expect(firstChoice([offer('a', 'best'), offer('b', 'possible')])?.plugin).toBe('a');
    expect(firstChoice([offer('a', 'possible'), offer('b', 'no')])?.plugin).toBe('a');
    expect(firstChoice([offer('a', 'possible'), offer('b', 'possible')])).toBeNull();
    expect(firstChoice([offer('a', 'no')])).toBeNull();
  });

  it('starts with what the plugin suggests, then its defaults', () => {
    expect(startingWith(offer('a', 'best'))).toEqual({ base: 'dev', days: 30 });
  });
});
