import { useState } from 'react';
import * as api from '../api/endpoints';
import { useToken } from '../auth/session-context';
import { Banner } from '../components/Banner';
import { errorMessage } from '../lib/errors';
import { useAsyncLoad } from '../lib/useAsyncLoad';
import type { ProjectInfo } from '../api/types';

const EMPTY = { name: '', path: '', base: 'main' };

// The Git repositories that cards may work on. For Admins only.
export function Projects() {
  const token = useToken();
  const { data, error, loading, reload } = useAsyncLoad(
    () => api.getWorkspace(token),
    [token],
  );
  const [form, setForm] = useState(EMPTY);
  // The project whose details are in the form, or null when adding one.
  const [editing, setEditing] = useState<string | null>(null);
  const [removing, setRemoving] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState('');
  const [done, setDone] = useState('');
  const [preparing, setPreparing] = useState('');

  async function run(change: () => Promise<unknown>, message: string) {
    setBusy(true);
    setFailed('');
    setDone('');
    try {
      await change();
      setDone(message);
      return true;
    } catch (e) {
      setFailed(errorMessage(e));
      return false;
    } finally {
      setBusy(false);
      await reload();
    }
  }

  async function prepare(name: string) {
    setPreparing(name);
    setFailed('');
    setDone('');
    try {
      setDone(`${name}: ${(await api.prepareProject(token, name)).result}`);
    } catch (e) {
      setFailed(errorMessage(e));
    } finally {
      setPreparing('');
    }
  }

  function closeForm() {
    setEditing(null);
    setForm(EMPTY);
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const project = {
      name: form.name.trim(),
      path: form.path.trim(),
      base: form.base.trim(),
    };
    const ok = editing
      ? await run(() => api.editProject(token, project), `Saved ${editing}.`)
      : await run(
          () => api.addProject(token, project),
          `Added ${project.name}. Cards can use it now.`,
        );
    if (ok) closeForm();
  }

  function startEditing(p: ProjectInfo) {
    setEditing(p.name);
    setForm({ name: p.name, path: p.path, base: p.base });
    setRemoving(null);
    setFailed('');
    setDone('');
  }

  const field = (key: keyof typeof EMPTY) => ({
    value: form[key],
    required: true,
    onChange: (e: React.ChangeEvent<HTMLInputElement>) =>
      setForm({ ...form, [key]: e.target.value }),
  });

  return (
    <div>
      <h2>Projects</h2>
      <p className="muted">
        Git repositories that cards may work on. Approved changes go to the
        branch <code>wyrtloom/main</code>; your own branches are never changed.
      </p>
      <Banner kind="error" text={error} />
      <Banner kind="error" text={failed} />
      <Banner kind="success" text={done} />
      {loading && <p className="muted">Loading…</p>}

      {data && !data.enabled && (
        <section className="panel">
          {data.restart_needed ? (
            <p>
              Projects are turned on in the configuration. Restart the Wyrtloom
              server, then reload this page to add some.
            </p>
          ) : (
            <>
              <p>
                Projects are turned off. Turning them on lets Wyrtloom run Git in
                the repositories you add here. Files on a card are sent to the
                model provider.
              </p>
              <button
                type="button"
                disabled={busy}
                onClick={() => void run(() => api.enableWorkspace(token), '')}
              >
                Turn on projects
              </button>
            </>
          )}
        </section>
      )}

      {data && (data.enabled || data.projects.length > 0) && (
        <table className="data-table">
          <thead>
            <tr>
              <th>Name</th>
              <th>Folder</th>
              <th>Starts from</th>
              <th>Open cards</th>
              {data.enabled && <th>Actions</th>}
            </tr>
          </thead>
          <tbody>
            {data.projects.map((p) => (
              <tr key={p.name}>
                <td>{p.name}</td>
                <td className="mono wrap">{p.path}</td>
                <td className="mono">{p.base}</td>
                <td>
                  {p.open_cards}
                  {p.in_use && <span className="muted"> (in use)</span>}
                  {data.enabled && !p.active && (
                    <div className="muted">Not loaded until a restart</div>
                  )}
                </td>
                {data.enabled && (
                  <td>
                    {removing === p.name ? (
                      <>
                        <div>
                          Take {p.name} off the list? The repository and its
                          branches stay as they are.
                          {p.open_cards > 0 &&
                            ' Its open cards cannot run without it.'}
                        </div>
                        <div className="row">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={async () => {
                              setRemoving(null);
                              if (editing === p.name) closeForm();
                              await run(
                                () => api.removeProject(token, p.name),
                                `Removed ${p.name}.`,
                              );
                            }}
                          >
                            Yes, remove
                          </button>
                          <button
                            type="button"
                            className="ghost"
                            onClick={() => setRemoving(null)}
                          >
                            Keep
                          </button>
                        </div>
                      </>
                    ) : (
                      <div className="row">
                        <button
                          type="button"
                          className="ghost"
                          disabled={busy || p.in_use}
                          title={p.in_use ? 'A card is using it' : undefined}
                          onClick={() => startEditing(p)}
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          className="ghost"
                          disabled={busy || p.in_use}
                          title={p.in_use ? 'A card is using it' : undefined}
                          onClick={() => setRemoving(p.name)}
                        >
                          Remove
                        </button>
                        {data.can_prepare && (
                          <button
                            type="button"
                            className="ghost"
                            disabled={preparing !== ''}
                            title="Downloads what its tests need. Do this once, and when its dependencies change."
                            onClick={() => void prepare(p.name)}
                          >
                            {preparing === p.name ? 'Preparing…' : 'Prepare checks'}
                          </button>
                        )}
                      </div>
                    )}
                  </td>
                )}
              </tr>
            ))}
            {data.projects.length === 0 && (
              <tr>
                <td colSpan={5} className="muted">
                  No projects yet. Add the first one below.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      )}

      {data?.enabled && (
        <form onSubmit={onSubmit} className="panel project-form">
          <h3>{editing ? `Edit ${editing}` : 'Add a project'}</h3>
          {!editing && (
            <label>
              Name
              <input {...field('name')} placeholder="my-app" />
            </label>
          )}
          <label>
            Folder, on the computer Wyrtloom runs on
            <input {...field('path')} placeholder="/home/you/my-app" />
          </label>
          <label>
            Branch that work starts from
            <input {...field('base')} />
          </label>
          <div className="row">
            <button type="submit" disabled={busy}>
              {busy ? 'Checking…' : editing ? 'Save' : 'Add project'}
            </button>
            {editing && (
              <button type="button" className="ghost" onClick={closeForm}>
                Cancel
              </button>
            )}
          </div>
        </form>
      )}
    </div>
  );
}
