import { useState } from 'react';
import * as api from '../api/endpoints';
import { useToken } from '../auth/session-context';
import { AddProject } from '../components/AddProject';
import { Banner } from '../components/Banner';
import { SettingFields } from '../components/SettingsForm';
import { TakeOver } from '../components/TakeOver';
import { errorMessage } from '../lib/errors';
import { useAsyncLoad } from '../lib/useAsyncLoad';
import type { ProjectInfo, Values } from '../api/types';

const EMPTY = { name: '', path: '', base: 'main' };

// The folders that cards may work on. For Admins only.
export function Projects() {
  const token = useToken();
  const { data, error, loading, reload } = useAsyncLoad(
    () => api.getWorkspace(token),
    [token],
  );
  const [form, setForm] = useState(EMPTY);
  // The project whose details are in the form, or null when adding one.
  const [editing, setEditing] = useState<string | null>(null);
  // Settings of the project in the form. An older server only knows its branch.
  const [settings, setSettings] = useState<Values>({});
  const [taking, setTaking] = useState<string | null>(null);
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
      ? await run(
          () =>
            data?.offers
              ? api.setProject(token, editing, project.path, settings)
              : api.editProject(token, project),
          `Saved ${editing}.`,
        )
      : await run(
          () => api.addProject(token, project),
          `Added ${project.name}. Cards can use it now.`,
        );
    if (ok) closeForm();
  }

  async function take(name: string, commit: string) {
    setTaking(null);
    let left: string[] = [];
    const ok = await run(async () => {
      left = (await api.takeOver(token, name, commit)).left;
    }, `The merged work for ${name} is in your folder.`);
    if (ok && left.length) {
      setDone('');
      setFailed(
        `You changed these meanwhile, so they were left alone: ${left.join(', ')}. The rest is in your folder.`,
      );
    }
  }

  function startEditing(p: ProjectInfo) {
    setEditing(p.name);
    setForm({ name: p.name, path: p.path, base: p.base });
    setSettings(p.settings ?? {});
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

  const schema = data?.projects.find((p) => p.name === editing)?.schema;

  return (
    <div>
      <h2>Projects</h2>
      <p className="muted">
        Folders that cards may work on. In a Git repository, approved changes go
        to the branch <code>wyrtloom/main</code>; your own branches are never
        changed.
        {data?.offers &&
          ' For a folder without Git they wait here until you put them into it.'}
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
                model provider. For folders without Git, turn on the plugin for
                plain folders in Settings instead.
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
              <th>{data.offers ? 'Kept with' : 'Starts from'}</th>
              <th>Open cards</th>
              {data.enabled && <th>Actions</th>}
            </tr>
          </thead>
          <tbody>
            {data.projects.map((p) => (
              <tr key={p.name}>
                <td>
                  {p.name}
                  {p.off && (
                    <div>
                      <strong>Switched off:</strong> {p.off}
                    </div>
                  )}
                </td>
                <td className="mono wrap">{p.path}</td>
                {data.offers ? <td>{p.workspace}</td> : <td className="mono">{p.base}</td>}
                <td>
                  {p.open_cards}
                  {p.in_use && <span className="muted"> (in use)</span>}
                  {data.enabled && !p.active && !p.off && (
                    <div className="muted">Not loaded until a restart</div>
                  )}
                </td>
                {data.enabled && (
                  <td>
                    {removing === p.name ? (
                      <>
                        <div>
                          Take {p.name} off the list? The folder stays as it
                          is.
                          {!!p.waiting &&
                            ' Merged work is not in it yet, and you could no longer put it there from here.'}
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
                        {p.off && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void run(() => api.lookAgain(token), '')}
                          >
                            Try again
                          </button>
                        )}
                        {!!p.waiting && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => setTaking(p.name)}
                          >
                            Merged work ({p.waiting}{' '}
                            {p.waiting === 1 ? 'file' : 'files'})
                          </button>
                        )}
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

      {taking && (
        <TakeOver
          key={taking}
          name={taking}
          busy={busy}
          onTake={(commit) => void take(taking, commit)}
          onClose={() => setTaking(null)}
        />
      )}

      {data?.offers && !editing && (
        <AddProject
          busy={busy}
          onAdd={(p) =>
            run(
              () => api.addChosenProject(token, p),
              `Added ${p.name}. Cards can use it now.`,
            )
          }
        />
      )}

      {data?.enabled && (!data.offers || editing) && (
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
          {schema ? (
            <SettingFields
              id={`edit-${editing}`}
              schema={schema}
              values={settings}
              editable
              onChange={(key, value) =>
                setSettings({ ...settings, [key]: value })
              }
            />
          ) : (
            !data.offers && (
              <label>
                Branch that work starts from
                <input {...field('base')} />
              </label>
            )
          )}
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
