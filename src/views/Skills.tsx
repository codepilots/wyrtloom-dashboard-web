import { useState } from 'react';
import { ApiError } from '../api/client';
import * as api from '../api/endpoints';
import type { FoundSkill } from '../api/types';
import { useSession, useToken } from '../auth/session-context';
import { isAdmin } from '../auth/token';
import { Banner } from '../components/Banner';
import { SkillChecks } from '../components/SkillChecks';
import { SkillDetail } from '../components/SkillDetail';
import { SkillSearch } from '../components/SkillSearch';
import { errorMessage } from '../lib/errors';
import { fitText, stateText } from '../lib/skills';
import { useAsyncLoad } from '../lib/useAsyncLoad';

const START = `---
name: my-skill
description: What it is for, and when to use it.
---
`;

// Advice that can be given to agents. Admins decide what is in use.
export function Skills() {
  const token = useToken();
  const { roles } = useSession();
  const admin = isAdmin(roles);
  // An older server has none, and Viewers may not see them.
  const { data: checks, reload: lookAgain } = useAsyncLoad(() => api.getSkillChecks(token).catch(() => null), [token]);
  const { data, error, loading, reload } = useAsyncLoad(
    () =>
      api.getSkills(token).catch((e) => {
        // A server from before there were skills.
        if (e instanceof ApiError && e.status === 404) return { on: false, skills: [] };
        throw e;
      }),
    [token, checks?.done],
  );
  const { data: projects } = useAsyncLoad(() => api.getProjects(token), [token]);
  const [open, setOpen] = useState<string | null>(null);
  const [find, setFind] = useState('');
  const [found, setFound] = useState<FoundSkill[] | null>(null);
  const [text, setText] = useState<string | null>(null);
  const [online, setOnline] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState('');

  async function run<T>(job: () => Promise<T>, then: (done: T) => void) {
    setBusy(true);
    setFailed('');
    try {
      then(await job());
    } catch (e) {
      setFailed(errorMessage(e));
    } finally {
      setBusy(false);
      await reload();
      void lookAgain();
    }
  }

  const look = () => run(() => api.findSkills(token), setFound);
  const matches = (s: { name: string; description: string }) =>
    `${s.name} ${s.description}`.toLowerCase().includes(find.trim().toLowerCase());

  return (
    <div>
      <h2>Skills</h2>
      <p className="muted">
        Advice for agents, in the Agent Skills format. You choose it on a card, or the agent finds it by itself. A skill gives an agent no new powers, and none is
        used before it was accepted, by an Admin or by a check if an Admin chose that. Its text is sent to the provider of the model.
      </p>
      <Banner kind="error" text={error} />
      <Banner kind="error" text={failed} />
      {loading && <p className="muted">Loading…</p>}
      {data && !data.on && (
        <p>This server keeps no skills. An Admin can turn them on in Settings, under Skills, which applies after a restart.</p>
      )}

      {data?.on && admin && (
        <div className="row">
          <button type="button" disabled={busy} onClick={() => void look()}>
            Look in my folders
          </button>
          <button type="button" onClick={() => setOnline(!online)}>
            {online ? 'Close the search' : 'Look on the web'}
          </button>
          <button type="button" onClick={() => setText(text === null ? START : null)}>
            {text === null ? 'Write one' : 'Close'}
          </button>
        </div>
      )}

      {data?.on && checks?.on && (
        <SkillChecks
          checks={checks}
          admin={admin}
          onChanged={() => void lookAgain()}
        />
      )}

      {online && data?.on && admin && (
        <section className="panel">
          <h3>On the web</h3>
          <SkillSearch
            held={data.skills}
            onTaken={(name) => {
              setOpen(name);
              void reload();
              void lookAgain();
            }}
          />
        </section>
      )}

      {text !== null && (
        <section className="panel">
          <p className="muted">To change a skill, use its name. The other files stay as they are. It then waits for a yes.</p>
          <textarea aria-label="SKILL.md" className="mono" rows={14} style={{ width: '100%' }} value={text} onChange={(e) => setText(e.target.value)} />
          <button
            type="button"
            disabled={busy}
            onClick={() =>
              void run(
                () => api.writeSkill(token, text),
                (used) => {
                  setText(null);
                  setOpen(used.name);
                },
              )
            }
          >
            Keep it
          </button>
        </section>
      )}

      {found && (
        <section className="panel">
          <h3>In your folders</h3>
          {found.length === 0 && <p>There is nothing. Which folders are looked at is in Settings, under Skills.</p>}
          <ul className="plain-list">
            {found.map((f) => (
              <li key={f.path}>
                <strong>{f.name || f.path}</strong>{' '}
                {f.problem ? (
                  <span>cannot be taken in: {f.problem}</span>
                ) : f.held ? (
                  <span className="muted">is here already</span>
                ) : (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      void run(
                        async () => {
                          const used = await api.takeInSkill(token, f.path);
                          setFound(await api.findSkills(token));
                          return used;
                        },
                        (used) => setOpen(used.name),
                      )
                    }
                  >
                    Take in
                  </button>
                )}
                <div className="muted">{f.description}</div>
              </li>
            ))}
          </ul>
          <button type="button" className="ghost" onClick={() => setFound(null)}>
            Close
          </button>
        </section>
      )}

      {open && (
        <SkillDetail key={open} name={open} admin={admin} projects={projects ?? []} checked={checks?.on ? checks.done : null} onChanged={() => void reload()} />
      )}

      {data && data.skills.length > 0 && (
        <>
          <p>
            <input type="search" aria-label="Find a skill" placeholder="find" value={find} onChange={(e) => setFind(e.target.value)} />
          </p>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>For</th>
                  <th>State</th>
                  <th>Needs</th>
                  <th>Length</th>
                </tr>
              </thead>
              <tbody>
                {data.skills.filter(matches).map((s) => (
                  <tr key={s.name}>
                    <td>
                      <button type="button" className="link" onClick={() => setOpen(s.name === open ? null : s.name)}>
                        {s.name}
                      </button>
                      {s.projects.length > 0 && <div className="muted">only {s.projects.join(', ')}</div>}
                    </td>
                    <td>{s.description}</td>
                    <td>{stateText(s)}</td>
                    <td>{fitText(s.needs)}</td>
                    <td>about {s.tokens} tokens</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
      {data?.on && data.skills.length === 0 && <p>There are none yet.</p>}
    </div>
  );
}
