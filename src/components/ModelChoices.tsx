import { useState } from 'react';
import * as api from '../api/endpoints';
import type { ModelChoice, ModelsOffered, SettingsChange } from '../api/types';
import { useToken } from '../auth/session-context';
import { errorMessage } from '../lib/errors';
import { idForModel } from '../lib/projects';
import { Banner } from './Banner';

const USUAL_CONTEXT = 8192;

// The models that cards can choose. An Admin names an address, sees what each provider
// has there, and picks one.
export function ModelChoices({
  choices,
  editable,
  busy,
  onChange,
}: {
  choices: ModelChoice[];
  editable: boolean;
  busy: boolean;
  onChange: (change: SettingsChange) => void;
}) {
  const token = useToken();
  const [address, setAddress] = useState('');
  const [offers, setOffers] = useState<ModelsOffered[] | null>(null);
  const [provider, setProvider] = useState('');
  const [model, setModel] = useState('');
  const [id, setId] = useState('');
  const [context, setContext] = useState(USUAL_CONTEXT);
  const [looking, setLooking] = useState(false);
  const [error, setError] = useState('');

  const found = (offers ?? []).filter((o) => o.models.length > 0);
  const models = found.find((o) => o.provider === provider)?.models ?? [];
  const chosen = models.find((m) => m.id === model);

  function pick(name: string, from: ModelsOffered['models']) {
    setModel(name);
    const known = from.find((m) => m.id === name);
    if (!known) return;
    setId(idForModel(name));
    setContext(known.context_tokens ?? USUAL_CONTEXT);
  }

  function ask(offer: ModelsOffered | undefined) {
    setProvider(offer?.provider ?? '');
    const only = offer?.models.length === 1 ? offer.models[0].id : '';
    pick(only, offer?.models ?? []);
  }

  async function look(e: React.FormEvent) {
    e.preventDefault();
    setLooking(true);
    setError('');
    setOffers(null);
    try {
      const all = await api.getModelsAt(token, address.trim());
      setOffers(all);
      ask(all.find((o) => o.models.length > 0));
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setLooking(false);
    }
  }

  function add(e: React.FormEvent) {
    e.preventDefault();
    const choice = { id: id.trim(), provider, address: address.trim(), model, context_tokens: context };
    onChange({ add_choices: [choice] });
  }

  return (
    <>
      {choices.length === 0 && <p className="muted">None yet. Cards use the usual model.</p>}
      {choices.map((c) => (
        <div key={c.id} className="setting-head">
          <div>
            {c.id}
            <div className="muted wrap">
              {c.model} at {c.address}
            </div>
          </div>
          {editable && (
            <button
              type="button"
              className="ghost"
              disabled={busy}
              aria-label={`Remove ${c.id}`}
              onClick={() => onChange({ drop_choices: [c.id] })}
            >
              Remove
            </button>
          )}
        </div>
      ))}
      {editable && (
        <form onSubmit={look} className="project-form">
          <label>
            Address to look for models at
            <input
              value={address}
              required
              placeholder="http://localhost:11434"
              onChange={(e) => {
                setAddress(e.target.value);
                setOffers(null);
              }}
            />
          </label>
          <div className="row">
            <button type="submit" className="ghost" disabled={busy || looking}>
              {looking ? 'Looking…' : 'Look for models'}
            </button>
          </div>
        </form>
      )}
      <Banner kind="error" text={error} />
      {offers && (
        <form onSubmit={add} className="project-form">
          {found.length > 1 && (
            <label>
              Provider
              <select
                value={provider}
                onChange={(e) => ask(found.find((o) => o.provider === e.target.value))}
              >
                {found.map((o) => (
                  <option key={o.provider} value={o.provider}>
                    {o.title}
                  </option>
                ))}
              </select>
            </label>
          )}
          {found.length === 1 && <p>Found by {found[0].title}.</p>}
          {offers
            .filter((o) => o.why)
            .map((o) => (
              <div key={o.provider} className="muted">
                {o.title}: {o.why}
              </div>
            ))}
          {found.length > 0 && (
            <>
              <label>
                Model ({models.length} to choose from; type to search)
                <input
                  list="models-found"
                  value={model}
                  required
                  onChange={(e) => pick(e.target.value, models)}
                />
              </label>
              <datalist id="models-found">
                {models.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.description}
                  </option>
                ))}
              </datalist>
              {chosen?.description && <div className="muted">{chosen.description}</div>}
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
                <button type="submit" disabled={busy || !chosen}>
                  Let cards choose it
                </button>
              </div>
            </>
          )}
        </form>
      )}
    </>
  );
}
