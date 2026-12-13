import { choicesOf, kindOf, stateOf } from '../lib/messages';
import type { ListenInfo, Listening, TopicInfo } from '../api/types';

// What a plugin wants to listen for. An Admin chooses what it may.
export function Listens({
  id,
  listens,
  editable,
  busy,
  onChange,
}: {
  id: string;
  listens: ListenInfo[];
  editable: boolean;
  busy: boolean;
  onChange: (topic: string, to: Listening) => void;
}) {
  if (!listens.length) return null;
  return (
    <div className="messages">
      <h4>Listens for</h4>
      {listens.map((l) => (
        <div className="setting" key={l.topic}>
          <label className="mono wrap" htmlFor={`${id}-${l.topic}`}>
            {l.topic}
          </label>
          {editable ? (
            <select
              id={`${id}-${l.topic}`}
              aria-describedby={`${id}-${l.topic}-about`}
              disabled={busy}
              value={l.state}
              onChange={(e) => onChange(l.topic, e.target.value as Listening)}
            >
              {choicesOf(l).map(([state, words]) => (
                <option key={state} value={state}>
                  {words}
                </option>
              ))}
            </select>
          ) : (
            <div id={`${id}-${l.topic}`}>{stateOf(l)}</div>
          )}
          <div className="muted" id={`${id}-${l.topic}-about`}>
            {l.about} {l.problem}
          </div>
        </div>
      ))}
    </div>
  );
}

export function Publishes({ topics }: { topics: TopicInfo[] }) {
  return (
    <ul className="messages">
      {topics.map((t) => (
        <li key={`${t.topic} ${t.version}`}>
          <span className="mono wrap">{t.topic}</span> {t.about}
          <div className="muted">
            {kindOf(t)}. Carries {t.carries.join(', ') || 'nothing'}.
          </div>
        </li>
      ))}
    </ul>
  );
}
