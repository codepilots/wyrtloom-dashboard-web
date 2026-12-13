import { useState } from 'react';
import * as api from '../api/endpoints';
import type { ModelChoice, ModelsOffered, SettingsChange } from '../api/types';
import { useToken } from '../auth/session-context';
import { errorMessage } from '../lib/errors';
import { Banner } from './Banner';
import { ModelFinder } from './ModelFinder';

// The models that cards can choose. An Admin looks at what the providers have that are set
// up, or at an address of another one, and picks a model.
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
  const [looking, setLooking] = useState(false);
  const [error, setError] = useState('');

  async function look(at?: string) {
    setLooking(true);
    setError('');
    setOffers(null);
    try {
      setOffers(await api.findModels(token, at));
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setLooking(false);
    }
  }

  return (
    <>
      {choices.length === 0 && <p className="muted">None yet. Cards use the usual model.</p>}
      {choices.map((c) => (
        <div key={c.id} className="setting-head">
          <div>
            {c.id}
            {[c, ...(c.then ?? [])].map((p, i) => (
              <div key={`${p.provider} ${p.address}`} className="muted wrap">
                {i > 0 && 'then '}
                {p.model} at {p.address}
                {p.limit_usd ? `, at most $${p.limit_usd} a month` : ''}
              </div>
            ))}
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
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void look(address.trim());
          }}
          className="project-form"
        >
          <div className="row">
            <button type="button" disabled={busy || looking} onClick={() => void look()}>
              {looking ? 'Looking…' : 'Find a model'}
            </button>
          </div>
          <label>
            Or look at the address of another provider
            <input
              value={address}
              required
              placeholder="http://localhost:11434"
              onChange={(e) => setAddress(e.target.value)}
            />
          </label>
          <div className="row">
            <button type="submit" className="ghost" disabled={busy || looking}>
              Look there
            </button>
          </div>
        </form>
      )}
      <Banner kind="error" text={error} />
      {offers && <ModelFinder offers={offers} busy={busy} onAdd={(c) => onChange({ add_choices: [c] })} />}
    </>
  );
}
