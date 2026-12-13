import { useState } from 'react';
import * as api from '../api/endpoints';
import type { OnlineSkill, SkillInfo } from '../api/types';
import { useToken } from '../auth/session-context';
import { errorMessage } from '../lib/errors';
import { heldAs } from '../lib/skills';
import { useAsyncLoad } from '../lib/useAsyncLoad';
import { Banner } from './Banner';

// Look for skills on the web, for Admins. Nothing is sent before they press Search.
export function SkillSearch({ words = '', held, onTaken }: { words?: string; held: SkillInfo[]; onTaken: (name: string) => void }) {
  const token = useToken();
  const { data: sources } = useAsyncLoad(() => api.getSkillSources(token).catch(() => []), [token]);
  const [picked, setPicked] = useState<string | null>(null);
  const [text, setText] = useState(words);
  const [found, setFound] = useState<{ source: string; skills: OnlineSkill[] } | null>(null);
  const [busy, setBusy] = useState('');
  const [failed, setFailed] = useState('');

  if (!sources) return null;
  if (sources.length === 0) {
    return <p className="muted">To look for skills on the web, turn on a place for that in Settings, such as ClawHub.</p>;
  }
  const source = picked ?? sources[0].name;

  async function run<T>(what: string, job: () => Promise<T>, then: (done: T) => void) {
    setBusy(what);
    setFailed('');
    try {
      then(await job());
    } catch (e) {
      setFailed(errorMessage(e));
    } finally {
      setBusy('');
    }
  }

  return (
    <div>
      <form
        className="row"
        onSubmit={(e) => {
          e.preventDefault();
          void run('Searching…', () => api.searchSkills(token, source, text), (skills) => setFound({ source, skills }));
        }}
      >
        <input type="search" aria-label="Words to search for" maxLength={200} required value={text} onChange={(e) => setText(e.target.value)} />
        <select aria-label="Where to search" value={source} onChange={(e) => setPicked(e.target.value)}>
          {sources.map((s) => (
            <option key={s.name} value={s.name}>
              {s.title}
            </option>
          ))}
        </select>
        <button type="submit" disabled={busy !== '' || !text.trim()}>
          Search
        </button>
      </form>
      <p className="muted">Strangers wrote these. One that you take in waits until it is accepted, and its files are not run.</p>
      {busy && <p role="status">{busy}</p>}
      <Banner kind="error" text={failed} />
      {found && found.skills.length === 0 && <p>Nothing was found. Try other words.</p>}
      {found && found.skills.length > 0 && (
        <ul className="plain-list">
          {found.skills.map((s) => {
            const here = heldAs(held, found.source, s.id);
            return (
              <li key={s.id}>
                {s.address ? (
                  <a href={s.address} target="_blank" rel="noreferrer noopener">
                    {s.name || s.id}
                  </a>
                ) : (
                  <strong>{s.name || s.id}</strong>
                )}{' '}
                <span className="muted">
                  by {s.by}, {s.about}
                </span>{' '}
                {here && <span>here as {here} </span>}
                <button
                  type="button"
                  disabled={busy !== ''}
                  onClick={() => void run(`Downloading ${s.name || s.id}…`, () => api.downloadSkill(token, found.source, s.id), (used) => onTaken(used.name))}
                >
                  {here ? 'Get its newest version' : 'Take in'}
                </button>
                <div className="muted">{s.description || `No description here. ${s.id}`}</div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
