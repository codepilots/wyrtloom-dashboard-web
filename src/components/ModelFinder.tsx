import { useState } from 'react';
import type { ModelChoice, ModelsOffered } from '../api/types';
import { choiceOf, costs, priceText, search, type FoundModel } from '../lib/models';
import { idForModel } from '../lib/projects';

const USUAL_CONTEXT = 8192;
// A provider can have hundreds.
const MOST_SHOWN = 12;

const keyOf = (f: FoundModel) => `${f.offer.provider} ${f.offer.address} ${f.model.id}`;

// Search what providers have by the name of a model, see who has it and for how much, and
// pick one for cards, or several in the order in which they are to be used.
export function ModelFinder({
  offers,
  busy,
  onAdd,
}: {
  offers: ModelsOffered[];
  busy: boolean;
  onAdd: (choice: ModelChoice) => void;
}) {
  const [query, setQuery] = useState('');
  const [picked, setPicked] = useState<FoundModel[]>([]);
  const [limits, setLimits] = useState<Record<string, number>>({});
  const [id, setId] = useState('');
  const [context, setContext] = useState(USUAL_CONTEXT);

  const found = search(offers, query);
  const count = offers.reduce((n, o) => n + o.models.length, 0);

  const placeOf = (f: FoundModel) => picked.findIndex((p) => p.offer === f.offer && p.model === f.model);

  // Only the same model can follow, so picking from another group starts anew.
  function toggle(choice: FoundModel, group: FoundModel[]) {
    const same = picked.filter((p) => group.some((g) => g.offer === p.offer && g.model === p.model));
    const at = placeOf(choice);
    const next = at >= 0 ? picked.filter((_, i) => i !== at) : [...same, choice];
    setPicked(next);
    if (same.length === 0) setId(idForModel(choice.model.id));
    // A conversation must fit at each of them.
    const sizes = next.flatMap((p) => p.model.context_tokens ?? []);
    setContext(sizes.length > 0 ? Math.min(...sizes) : USUAL_CONTEXT);
  }

  function add(e: React.FormEvent) {
    e.preventDefault();
    if (picked.length === 0) return;
    onAdd(choiceOf(id.trim(), picked, context, picked.map((p) => limits[keyOf(p)] ?? 0)));
  }

  return (
    <form onSubmit={add} className="project-form">
      {offers
        .filter((o) => o.why)
        .map((o) => (
          <div key={`${o.provider} ${o.address}`} className="muted wrap">
            {o.title} at {o.address}: {o.why}
          </div>
        ))}
      {count > 0 && (
        <label>
          Search {count} models by name
          <input
            type="search"
            value={query}
            placeholder="opus 5.5"
            onChange={(e) => {
              setQuery(e.target.value);
              setPicked([]);
            }}
          />
        </label>
      )}
      {count > 0 && found.length === 0 && <p className="muted">No provider has a model of that name.</p>}
      {found.slice(0, MOST_SHOWN).map((group) => (
        <fieldset key={group.map((f) => f.model.id).join(' ')} disabled={busy}>
          <legend>{group[0].model.description ?? group[0].model.id}</legend>
          {group.map((f) => (
            <div key={keyOf(f)}>
              <label className="check-line">
                <input
                  type="checkbox"
                  checked={placeOf(f) >= 0}
                  onChange={() => toggle(f, group)}
                />
                {f.offer.title}
                <span className="tag">{priceText(f.model.price, f.model.in_plan)}</span>
              </label>
              <div className="muted wrap">
                {f.model.id} at {f.offer.address}
              </div>
            </div>
          ))}
        </fieldset>
      ))}
      {found.length > MOST_SHOWN && (
        <p className="muted">And {found.length - MOST_SHOWN} more. Type more of the name.</p>
      )}
      {picked.length > 0 && (
        <>
          {picked.length > 1 ? (
            <div>
              Cards use these in order. They go on to the next one when the credit is used up or your limit is reached:
              <ol>
                {picked.map((p) => (
                  <li key={keyOf(p)}>{p.offer.title}</li>
                ))}
              </ol>
              <span className="muted">To change the order, untick them and tick them again.</span>
            </div>
          ) : (
            <p className="muted">Tick another provider of this model too, and cards go on there when this one is used up.</p>
          )}
          {picked
            .filter((p) => costs(p.model))
            .map((p) => (
              <label key={keyOf(p)}>
                Most to spend at {p.offer.title} each month, in US dollars{picked.length > 1 ? '' : ' (may be left empty)'}
                <input
                  type="number"
                  min={1}
                  step={1}
                  required={picked.length > 1}
                  value={limits[keyOf(p)] || ''}
                  onChange={(e) => setLimits({ ...limits, [keyOf(p)]: Number(e.target.value) })}
                />
              </label>
            ))}
          <label>
            What cards call it
            <input value={id} required maxLength={40} onChange={(e) => setId(e.target.value)} />
          </label>
          <label>
            Tokens it takes in and gives out together
            <input
              type="number"
              required
              min={1}
              step={1}
              value={context || ''}
              onChange={(e) => setContext(Number(e.target.value))}
            />
          </label>
          <div className="row">
            <button type="submit" disabled={busy}>
              Let cards choose it
            </button>
          </div>
        </>
      )}
    </form>
  );
}
