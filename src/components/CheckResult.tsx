import type { Check } from '../api/types';
import { findings, numbers, VERDICTS } from '../lib/check';

// What the check of an agent's work found. Every text in it may be a model's or a
// test's own words, so all of it is shown as plain text.
export function CheckResult({ check }: { check: Check }) {
  const verdict = VERDICTS[check.verdict];
  const tools = check.measured?.tools.join(', ');
  return (
    <section className="check" aria-label="Check">
      <p>
        <strong className={`verdict verdict-${verdict.kind}`}>
          {verdict.label}
        </strong>{' '}
        {check.reasons.join('; ')}
      </p>
      <dl className="check-numbers">
        {numbers(check).map(([name, value]) => (
          <div key={name}>
            <dt>{name}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      {findings(check).map((s) => (
        <details key={s.title} open={s.alarm}>
          <summary className={s.alarm ? 'check-alarm' : undefined}>
            {s.title} ({s.items.length})
          </summary>
          <ul>
            {s.items.map((item, i) => (
              <li key={i} className="run-text">
                {item}
              </li>
            ))}
          </ul>
        </details>
      ))}
      {tools && <p className="muted">Checked with {tools}.</p>}
    </section>
  );
}
