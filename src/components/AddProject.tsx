import { useState } from 'react';
import * as api from '../api/endpoints';
import type { ChosenProject, Offer, Values } from '../api/types';
import { useToken } from '../auth/session-context';
import { errorMessage } from '../lib/errors';
import { firstChoice, nameFor, sortOffers, startingWith } from '../lib/projects';
import { Banner } from './Banner';
import { SettingFields } from './SettingsForm';

// Name a folder, see what each plugin would do with it, and choose one.
export function AddProject({
  busy,
  onAdd,
}: {
  busy: boolean;
  onAdd: (project: ChosenProject) => Promise<boolean>;
}) {
  const token = useToken();
  const [source, setSource] = useState('');
  const [offers, setOffers] = useState<Offer[] | null>(null);
  const [chosen, setChosen] = useState<Offer | null>(null);
  const [name, setName] = useState('');
  const [settings, setSettings] = useState<Values>({});
  const [looking, setLooking] = useState(false);
  const [error, setError] = useState('');

  function choose(offer: Offer | null) {
    setChosen(offer);
    setSettings(offer ? startingWith(offer) : {});
  }

  function forget() {
    setOffers(null);
    choose(null);
  }

  async function look(e: React.FormEvent) {
    e.preventDefault();
    setLooking(true);
    setError('');
    forget();
    try {
      const found = await api.getOffers(token, source.trim());
      setOffers(found);
      choose(firstChoice(found));
      setName(nameFor(source));
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setLooking(false);
    }
  }

  async function add(e: React.FormEvent) {
    e.preventDefault();
    if (!chosen) return;
    const project = {
      name: name.trim(),
      source: source.trim(),
      workspace: chosen.plugin,
      settings,
      agreed: chosen.will,
    };
    if (await onAdd(project)) setSource('');
    // Also after a failure: things may be different from what was shown.
    forget();
  }

  const { usable, others } = sortOffers(offers ?? []);
  return (
    <section className="panel project-form">
      <h3>Add a project</h3>
      <Banner kind="error" text={error} />
      <form onSubmit={look} className="project-form">
        <label>
          Folder, on the computer Wyrtloom runs on
          <input
            value={source}
            required
            placeholder="/home/you/my-app"
            onChange={(e) => {
              setSource(e.target.value);
              forget();
            }}
          />
        </label>
        <div className="row">
          <button type="submit" className={offers ? 'ghost' : undefined} disabled={busy || looking}>
            {looking ? 'Looking…' : 'Look at it'}
          </button>
        </div>
      </form>
      {offers && (
        <form onSubmit={add} className="project-form">
          {usable.length > 0 && (
            <fieldset disabled={busy}>
              <legend>How to keep its versions</legend>
              {usable.map((o) => (
                <div key={o.plugin}>
                  <label className="check-line">
                    <input
                      type="radio"
                      name="workspace"
                      checked={chosen?.plugin === o.plugin}
                      onChange={() => choose(o)}
                    />
                    {o.title}
                    {o.fit === 'best' && <span className="tag">fits best</span>}
                  </label>
                  <div className="muted">{o.says}</div>
                </div>
              ))}
            </fieldset>
          )}
          {usable.length === 0 && <p>No plugin that is turned on can use this.</p>}
          {others.map((o) => (
            <div key={o.plugin} className="muted">
              {o.title}: {o.says}
            </div>
          ))}
          {chosen && (
            <>
              {chosen.will.length > 0 && (
                <div className="ask">
                  <p>Adding the project will:</p>
                  <ul>
                    {chosen.will.map((w) => (
                      <li key={w} className="wrap">
                        {w}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              <label>
                Name
                <input value={name} required onChange={(e) => setName(e.target.value)} />
              </label>
              <SettingFields
                id={`new-${chosen.plugin}`}
                schema={chosen.schema}
                values={settings}
                editable
                onChange={(key, value) => setSettings({ ...settings, [key]: value })}
              />
              <div className="row">
                <button type="submit" disabled={busy}>
                  {busy ? 'Adding…' : chosen.will.length > 0 ? 'Yes, add project' : 'Add project'}
                </button>
              </div>
            </>
          )}
        </form>
      )}
    </section>
  );
}
