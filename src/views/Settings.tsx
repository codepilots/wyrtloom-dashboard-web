import { useState } from 'react';
import { ApiError } from '../api/client';
import * as api from '../api/endpoints';
import { useSession, useToken } from '../auth/session-context';
import { isAdmin } from '../auth/token';
import { Banner } from '../components/Banner';
import { ModelChoices } from '../components/ModelChoices';
import { Listens, Publishes } from '../components/PluginMessages';
import { SettingsForm } from '../components/SettingsForm';
import { errorMessage } from '../lib/errors';
import { useAsyncLoad } from '../lib/useAsyncLoad';
import type { PluginSettings, SettingsChange, Values } from '../api/types';

// Questions and outcomes are often far from the button that was pressed, as the page is long.
const bringIntoView = (el: HTMLElement | null) => el?.scrollIntoView({ block: 'center' });

// Everything that can be set, as the core and its plugins describe it. Admins may
// change it; others may look.
export function Settings() {
  const token = useToken();
  const admin = isAdmin(useSession().roles);
  const { data, error, loading, reload } = useAsyncLoad(() => api.getSettings(token), [token]);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState('');
  const [done, setDone] = useState<string[]>([]);
  // A change that the server wants a clear yes to, and what it asks. `at` is the group.
  const [asked, setAsked] = useState<{ at: string; change: SettingsChange; questions: string[] } | null>(null);
  // Counts saves, to start the forms afresh after each.
  const [saves, setSaves] = useState(0);

  async function save(at: string, change: SettingsChange) {
    setBusy(true);
    setFailed('');
    setDone([]);
    setAsked(null);
    try {
      setDone((await api.changeSettings(token, change)).done);
      setSaves((n) => n + 1);
      await reload();
    } catch (e) {
      if (e instanceof ApiError && e.questions.length) setAsked({ at, change, questions: e.questions });
      else setFailed(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  const question = (at: string) =>
    asked?.at === at && (
      <div className="ask" role="alert" ref={bringIntoView}>
        <p>This will:</p>
        <ul>
          {asked.questions.map((q) => (
            <li key={q}>{q}</li>
          ))}
        </ul>
        <div className="row">
          <button
            type="button"
            disabled={busy}
            onClick={() => void save(at, { ...asked.change, agreed: asked.questions })}
          >
            Yes, do this
          </button>
          <button type="button" className="ghost" onClick={() => setAsked(null)}>
            No
          </button>
        </div>
      </div>
    );

  const plugin = (p: PluginSettings) => {
    const toggle = { plugins: { [p.id]: { enabled: !p.enabled } } };
    return (
      <section className="panel" key={p.id} aria-label={p.id}>
        <div className="setting-head">
          <h3>{p.schema.title || p.id}</h3>
          <span className={p.enabled ? 'tag on' : 'tag'}>{p.enabled ? 'On' : 'Off'}</span>
          {admin && !p.locked && (
            <button type="button" className="ghost" disabled={busy} onClick={() => void save(p.id, toggle)}>
              Turn {p.enabled ? 'off' : 'on'}
            </button>
          )}
        </div>
        {p.schema.description && <p>{p.schema.description}</p>}
        {question(p.id)}
        <SettingsForm
          key={saves}
          id={p.id}
          schema={p.schema}
          values={p.values}
          editable={admin}
          busy={busy}
          onSave={(settings: Values) => void save(p.id, { plugins: { [p.id]: { settings } } })}
        />
        {p.trouble && <Banner kind="error" text={p.trouble} />}
        <Listens
          id={p.id}
          listens={p.listens ?? []}
          editable={admin}
          busy={busy}
          onChange={(topic, to) => void save(p.id, { plugins: { [p.id]: { listens: { [topic]: to } } } })}
        />
        <details>
          <summary className="muted">About this plugin</summary>
          <p className="mono wrap">
            {p.id} {p.version}, {p.contract}
          </p>
          <p>
            {p.permissions.length ? `It may ${p.permissions.join('; ')}.` : 'It needs no permissions.'}
          </p>
          {p.publishes && p.publishes.length > 0 && (
            <>
              <p>It publishes:</p>
              <Publishes topics={p.publishes} />
            </>
          )}
          {p.locked && <p className="muted">{p.locked}</p>}
        </details>
      </section>
    );
  };

  return (
    <div className="settings-view">
      <h2>Settings</h2>
      <Banner kind="error" text={error} />
      {failed && (
        <div ref={bringIntoView}>
          <Banner kind="error" text={failed} />
        </div>
      )}
      {done.length > 0 && (
        <div ref={bringIntoView}>
          <Banner kind="success" text={`Saved: ${done.join('; ')}.`} />
        </div>
      )}
      {data?.restart_needed && (
        <p className="panel" role="status">
          The settings have changed since Wyrtloom was started. Restart it to use them.
        </p>
      )}
      {loading && <p className="muted">Loading…</p>}
      {data?.sections.map((s) => (
        <section className="panel" key={s.id} aria-label={s.schema.title || s.id}>
          <h3>{s.schema.title || s.id}</h3>
          <p>{s.schema.description}</p>
          {question(s.id)}
          <SettingsForm
            key={saves}
            id={s.id}
            schema={s.schema}
            values={s.values}
            editable={admin}
            busy={busy}
            onSave={(values) => void save(s.id, { sections: { [s.id]: values } })}
          />
        </section>
      ))}
      {data?.choices && (
        <section className="panel" aria-label="Models for cards">
          <h3>Models for cards</h3>
          <p>Other models that a card can be given to.</p>
          {question('choices')}
          <ModelChoices
            key={saves}
            choices={data.choices}
            editable={admin}
            busy={busy}
            onChange={(change) => void save('choices', change)}
          />
        </section>
      )}
      {data && <h2>Plugins</h2>}
      {data?.plugins.map(plugin)}
      {data?.publishes && (
        <section className="panel" aria-label="Messages">
          <h3>Messages</h3>
          <p>
            What Wyrtloom itself tells plugins that listen.
          </p>
          <Publishes topics={data.publishes} />
        </section>
      )}
    </div>
  );
}
