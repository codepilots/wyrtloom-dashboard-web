import { useState } from 'react';
import * as api from '../api/endpoints';
import type { SkillVersion } from '../api/types';
import { useToken } from '../auth/session-context';
import { errorMessage } from '../lib/errors';
import { changedLines, needText, shortSum, versionTitle } from '../lib/skills';
import { useAsyncLoad } from '../lib/useAsyncLoad';
import { Banner } from './Banner';

// One skill with its versions, texts and history. Mount it with the name as key.
export function SkillDetail({
  name,
  admin,
  projects,
  onChanged,
}: {
  name: string;
  admin: boolean;
  projects: string[];
  onChanged: () => void;
}) {
  const token = useToken();
  const { data, error, reload } = useAsyncLoad(() => api.getSkill(token, name), [token, name]);
  const [picked, setPicked] = useState<string | null>(null);
  const [failed, setFailed] = useState('');
  const [busy, setBusy] = useState(false);

  async function run(change: () => Promise<unknown>) {
    setBusy(true);
    setFailed('');
    try {
      await change();
    } catch (e) {
      setFailed(errorMessage(e));
    } finally {
      setBusy(false);
      await reload();
      onChanged();
    }
  }

  if (!data) {
    return error ? <Banner kind="error" text={error} /> : <p className="muted">Loading…</p>;
  }
  const { skill, versions, history } = data;
  const shown =
    versions.find((v) => v.checksum === (picked ?? skill.waiting ?? skill.current)) ?? versions[0];

  return (
    <section className="panel" aria-label={`Skill ${name}`}>
      <h3>{name}</h3>
      <Banner kind="error" text={error || failed} />
      {admin && (
        <div className="row">
          <button type="button" disabled={busy} onClick={() => void run(() => api.changeSkill(token, name, { on: !skill.on }))}>
            {skill.on ? 'Turn off' : 'Turn on'}
          </button>
          {projects.length > 0 && (
            <label>
              For{' '}
              <select
                value=""
                disabled={busy}
                onChange={(e) => {
                  const p = e.target.value;
                  const now = skill.projects.includes(p) ? skill.projects.filter((x) => x !== p) : [...skill.projects, p];
                  void run(() => api.changeSkill(token, name, { projects: p === '*' ? [] : now }));
                }}
              >
                <option value="">{skill.projects.join(', ') || 'all projects'}</option>
                {skill.projects.length > 0 && <option value="*">all projects</option>}
                {projects.map((p) => (
                  <option key={p} value={p}>
                    {skill.projects.includes(p) ? `not ${p}` : skill.projects.length ? `also ${p}` : `only ${p}`}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>
      )}

      <label>
        Version{' '}
        <select value={shown.checksum} onChange={(e) => setPicked(e.target.value)}>
          {versions.map((v) => (
            <option key={v.checksum} value={v.checksum}>
              {shortSum(v.checksum)}, {v.added.slice(0, 10)}: {versionTitle(v, skill.current)}
            </option>
          ))}
        </select>
      </label>
      <Version
        key={shown.checksum}
        name={name}
        version={shown}
        current={skill.current}
        admin={admin}
        busy={busy}
        onAccept={(confirmed) => void run(() => api.acceptSkill(token, name, shown.checksum, confirmed))}
        onRefuse={() => void run(() => api.refuseSkill(token, name, shown.checksum))}
      />

      <h4>History</h4>
      <ol className="history">
        {history.map((h, i) => (
          <li key={i}>
            {h.what}
            {h.version && <span className="mono"> {shortSum(h.version)}</span>}
            {h.before && h.before !== h.version && (
              <span className="muted">
                {' '}
                (in use before: <span className="mono">{shortSum(h.before)}</span>)
              </span>
            )}
            <span className="muted">
              {' '}
              by {h.by} at {h.at}
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}

function Version({
  name,
  version,
  current,
  admin,
  busy,
  onAccept,
  onRefuse,
}: {
  name: string;
  version: SkillVersion;
  current: string | null;
  admin: boolean;
  busy: boolean;
  onAccept: (confirmed: boolean) => void;
  onRefuse: () => void;
}) {
  const token = useToken();
  const [path, setPath] = useState('SKILL.md');
  const [asking, setAsking] = useState(false);
  const other = current && current !== version.checksum ? current : null;
  const { data, error } = useAsyncLoad(
    async () => ({
      files: await api.getSkillFiles(token, name, version.checksum),
      before: other ? await api.getSkillFiles(token, name, other) : null,
    }),
    [token, name, version.checksum, other],
  );
  const inUse = version.checksum === current;
  const text = data?.files[path];
  const before = data?.before?.[path];
  const changed = text != null && before != null && text !== before ? changedLines(before, text) : null;
  const gone = Object.keys(data?.before ?? {}).filter((p) => !(p in (data?.files ?? {})));

  return (
    <>
      <dl className="detail">
        <dt>For</dt>
        <dd>{version.description}</dd>
        <dt>From</dt>
        <dd className="wrap">
          {version.from}, by {version.by}
        </dd>
        <dt>Length</dt>
        <dd>about {version.tokens} tokens, sent with every step</dd>
        {version.licence && (
          <>
            <dt>Licence</dt>
            <dd>{version.licence}</dd>
          </>
        )}
        <dt>Needs</dt>
        <dd>
          {version.compatibility && <div>“{version.compatibility}”</div>}
          {version.needs.length === 0 && !version.compatibility && 'nothing that was found'}
          {version.needs.map((n, i) => (
            <div key={i}>
              {needText(n)} <span className="muted">{n.stated ? 'as it says' : 'found in its files'}</span>
            </div>
          ))}
          {version.needs.length > 0 && (
            <div className="muted">
              Agents here only have the card’s files and, with checks on, small programs in a sandbox. A skill gives
              them nothing more, so this one may help only in part.
            </div>
          )}
        </dd>
        {version.odd.length > 0 && (
          <>
            <dt>Odd</dt>
            <dd>{version.odd.join('; ')}</dd>
          </>
        )}
      </dl>

      {version.signs.length > 0 && (
        <div className="banner banner-error">
          <strong>Look at these lines first:</strong>
          <ul>
            {version.signs.map((s, i) => (
              <li key={i}>
                <button type="button" className="link" onClick={() => setPath(s.path)}>
                  {s.path}
                  {s.line > 0 && `:${s.line}`}
                </button>{' '}
                {s.what}
              </li>
            ))}
          </ul>
        </div>
      )}

      <Banner kind="error" text={error} />
      {data && (
        <>
          {gone.length > 0 && <p>No longer has: {gone.join(', ')}</p>}
          <label>
            File{' '}
            <select value={path} onChange={(e) => setPath(e.target.value)}>
              {Object.keys(data.files).map((p) => (
                <option key={p} value={p}>
                  {p}
                  {data.before && (!(p in data.before) ? ' (new)' : data.before[p] !== data.files[p] ? ' (changed)' : '')}
                </option>
              ))}
            </select>
          </label>
          {changed && <p className="muted">Compared with the version in use:</p>}
          {changed ? (
            <pre className="diff" tabIndex={0} aria-label="What changed">
              {changed.map((line, i) => (
                <span key={i} className={`diff-${line.kind}`}>
                  {line.text + '\n'}
                </span>
              ))}
            </pre>
          ) : (
            <pre className="diff" tabIndex={0} aria-label={path}>
              {text ?? 'This file is not text.'}
            </pre>
          )}
        </>
      )}

      {admin && (
        <div className="row">
          {!inUse &&
            (asking ? (
              <span role="alert">
                <strong>Give it to agents all the same?</strong>{' '}
                <button type="button" disabled={busy} onClick={() => onAccept(true)}>
                  Yes
                </button>{' '}
                <button type="button" onClick={() => setAsking(false)}>
                  No
                </button>
              </span>
            ) : (
              <button
                type="button"
                disabled={busy || !data}
                onClick={() => (version.signs.length > 0 && version.standing !== 'accepted' ? setAsking(true) : onAccept(false))}
              >
                {version.standing === 'accepted' ? 'Go back to this version' : 'Accept'}
              </button>
            ))}
          {version.standing !== 'refused' && (
            <button type="button" disabled={busy} onClick={onRefuse}>
              {inUse ? 'Stop using it' : 'Refuse'}
            </button>
          )}
        </div>
      )}
    </>
  );
}
