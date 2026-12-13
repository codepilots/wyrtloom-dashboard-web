import { describe, expect, it } from 'vitest';
import type { ModelsOffered } from '../api/types';
import { choiceOf, costs, priceText, sameName, search } from './models';

const offer = (provider: string, ...ids: string[]): ModelsOffered => ({
  provider,
  title: provider,
  address: `https://${provider}.example`,
  models: ids.map((id) => ({ id, description: null, context_tokens: null, price: null })),
  why: null,
});
const nous = offer('nous', 'anthropic/claude-opus-5', 'anthropic/claude-opus-5.5:batch', 'anthropic/claude-opus-5.5');
const claude = offer('claude', 'claude-opus-5-5', 'claude-haiku-5-5');

describe('models', () => {
  it('puts together what is probably the same model', () => {
    const all = search([nous, claude], 'opus');
    expect(all[0].map((f) => [f.offer.provider, f.model.id])).toEqual([
      ['nous', 'anthropic/claude-opus-5.5'],
      ['claude', 'claude-opus-5-5'],
    ]);
    expect(all).toHaveLength(3);
    expect(sameName('~anthropic/claude-opus-latest')).not.toBe(sameName('claude-opus-5-5'));
  });

  it('finds a model however its version is written', () => {
    for (const query of ['opus 5.5', 'Opus 5-5', 'claude-opus-5.5']) {
      expect(search([nous, claude], query)[0].map((f) => f.offer.provider)).toEqual(['nous', 'claude']);
    }
    expect(search([nous, claude], 'sonnet')).toEqual([]);
  });

  it('says what a model costs', () => {
    expect(priceText({ input: 4, output: 20, more_above: null })).toBe('$4 in, $20 out per million tokens');
    expect(priceText({ input: 0.01, output: 0.04, more_above: 272000 })).toBe(
      '$0.01 in, $0.04 out per million tokens, more for requests above 272,000 tokens',
    );
    expect(priceText({ input: 0, output: 0, more_above: null })).toBe('Free');
    expect(priceText(null)).toBe('Price not known');
    expect(priceText(null, true)).toBe('Included in your plan');
  });

  it('puts providers in the order they were picked, with limits where money is spent', () => {
    const places = search([nous, claude], 'opus 5.5')[0].reverse();
    places[0].model.in_plan = true;
    places[1].model.context_tokens = 100000;
    expect(places.map((p) => costs(p.model))).toEqual([false, true]);
    expect(choiceOf('opus', places, 200000, [7, 20])).toEqual({
      id: 'opus',
      provider: 'claude',
      address: 'https://claude.example',
      model: 'claude-opus-5-5',
      context_tokens: 200000,
      then: [
        {
          provider: 'nous',
          address: 'https://nous.example',
          model: 'anthropic/claude-opus-5.5',
          context_tokens: 100000,
          limit_usd: 20,
        },
      ],
    });
    // An older server refuses fields that it does not know.
    expect(Object.keys(choiceOf('opus', places.slice(0, 1), 8192, [0]))).not.toContain('then');
  });
});
