import type { ModelChoice, ModelInfo, ModelsOffered, Price } from '../api/types';

export interface FoundModel {
  offer: ModelsOffered;
  model: ModelInfo;
}

// Providers spell the same model differently: claude-opus-5-5 is anthropic/claude-opus-5.5
// elsewhere. What follows a colon stays, as `:batch` or `:free` is not the same thing. This
// is a guess from the name, for a person to confirm.
export function sameName(id: string): string {
  return (id.split('/').pop() ?? id).toLowerCase().replace(/[._]/g, '-');
}

// Models with all the words of `query` in their names, with what is probably the same
// model put together. Those that most providers have come first.
export function search(offers: ModelsOffered[], query: string): FoundModel[][] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const groups = new Map<string, FoundModel[]>();
  for (const offer of offers) {
    for (const model of offer.models) {
      const key = sameName(model.id);
      const text = `${model.id} ${key} ${model.description ?? ''}`.toLowerCase();
      if (!words.every((w) => text.includes(w) || key.includes(sameName(w)))) continue;
      groups.set(key, [...(groups.get(key) ?? []), { offer, model }]);
    }
  }
  return [...groups.values()].sort((a, b) => b.length - a.length);
}

const dollars = (n: number) => `$${n.toLocaleString('en-US', { maximumFractionDigits: 4 })}`;

export function priceText(price: Price | null | undefined, inPlan = false): string {
  if (inPlan) return 'Included in your plan';
  if (!price) return 'Price not known';
  if (price.input === 0 && price.output === 0) return 'Free';
  const more = price.more_above
    ? `, more for requests above ${price.more_above.toLocaleString('en-US')} tokens`
    : '';
  return `${dollars(price.input)} in, ${dollars(price.output)} out per million tokens${more}`;
}

// Whether using it can cost money, as far as is known.
export function costs({ in_plan, price }: ModelInfo): boolean {
  return !in_plan && !(price && price.input === 0 && price.output === 0);
}

// A choice for cards of `places`, in that order. `limits` has dollars a month by place.
export function choiceOf(id: string, places: FoundModel[], context: number, limits: number[]): ModelChoice {
  const [first, ...then] = places.map(({ offer, model }, i) => ({
    provider: offer.provider,
    address: offer.address,
    model: model.id,
    context_tokens: Math.min(context, model.context_tokens ?? context),
    ...(limits[i] > 0 && costs(model) ? { limit_usd: limits[i] } : {}),
  }));
  // Left out if there are none, as older servers refuse what they do not know.
  return { id, ...first, ...(then.length > 0 ? { then } : {}) };
}
