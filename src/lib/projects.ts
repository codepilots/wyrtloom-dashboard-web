import type { Offer, Values } from '../api/types';
import { fieldsOf } from './settings';

// A name for a project in this folder, in the characters that names may have.
export function nameFor(source: string): string {
  const last = source.trim().replace(/\/+$/, '').replace(/\.git$/, '').split(/[/:]/).pop() ?? '';
  return last.replace(/[^A-Za-z0-9._-]+/g, '-').replace(/^[^A-Za-z0-9]+|-+$/g, '').slice(0, 100);
}

// What cards can call a model: the end of its name, in the characters that are allowed.
export function idForModel(model: string): string {
  const last = model.split('/').pop() ?? '';
  return last.replace(/[^A-Za-z0-9._-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);
}

// The offers a person can choose from, the best first, and the others.
export function sortOffers(offers: Offer[]): { usable: Offer[]; others: Offer[] } {
  return {
    usable: offers.filter((o) => o.fit !== 'no'),
    others: offers.filter((o) => o.fit === 'no'),
  };
}

// The offer to select at first: the one that fits best, and none if two fit equally well.
export function firstChoice(offers: Offer[]): Offer | null {
  const [first, second] = sortOffers(offers).usable;
  return first && first.fit !== second?.fit ? first : null;
}

// The settings a project starts with: what the plugin suggests for it, or else the defaults.
export function startingWith(offer: Offer): Values {
  const defaults = fieldsOf(offer.schema).map((f) => [f.key, f.schema.default] as const);
  return { ...Object.fromEntries(defaults.filter(([, v]) => v !== undefined)), ...offer.settings };
}
