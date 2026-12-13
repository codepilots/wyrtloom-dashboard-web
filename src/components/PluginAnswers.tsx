import type { Answered } from '../api/types';
import { shown } from '../lib/check';

// What plugins said about finished work. Those with nothing to say about it are left out.
export function PluginAnswers({ answers }: { answers?: Answered[] }) {
  const rows = shown(answers);
  if (!rows.length) return null;
  return (
    <div className="answers">
      <h4>What plugins say</h4>
      <ul>
        {rows.map(([a, label, kind]) => (
          <li key={a.listener}>
            <span className={`verdict verdict-${kind}`}>{label}</span>{' '}
            <span className="mono">{a.listener}</span>
            {a.reason && <div className="run-text">{a.reason}</div>}
          </li>
        ))}
      </ul>
    </div>
  );
}
