import { useEffect, useState } from 'react';
import * as api from '../api/endpoints';
import { useToken } from '../auth/session-context';
import { useAsyncLoad } from '../lib/useAsyncLoad';
import { Banner } from './Banner';
import type { ModelCall } from '../api/types';

interface ModelRepliesProps {
  taskId: string;
  // Changes whenever the task does, to fetch new replies.
  version: string;
  // Whether more replies may come without the task changing.
  running: boolean;
  // Whether to show the last reply at once, because something went wrong.
  openLast: boolean;
}

const REFRESH_MS = 3000;

function problem(call: ModelCall): string {
  if (call.outcome === 'Completed') return '';
  return 'Failed' in call.outcome ? call.outcome.Failed : call.outcome.Partial;
}

// What the model replied to each call, word for word.
export function ModelReplies({
  taskId,
  version,
  running,
  openLast,
}: ModelRepliesProps) {
  const token = useToken();
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => setTick((t) => t + 1), REFRESH_MS);
    return () => clearInterval(timer);
  }, [running]);
  const { data, error, loading } = useAsyncLoad(
    () => api.getCalls(token, taskId),
    [token, taskId, version, tick],
  );
  const calls = data ?? [];

  return (
    <section aria-label="Model replies">
      <h3>Model replies</h3>
      <Banner kind="error" text={error} />
      {loading && !data && <p className="muted">Loading…</p>}
      {data && calls.length === 0 && <p className="muted">None yet.</p>}
      {calls.map((call, i) => (
        <details key={call.at} open={openLast && i === calls.length - 1}>
          <summary>
            Reply {i + 1}{' '}
            <span className="muted">
              {new Date(call.at).toLocaleString()} · {call.model} at{' '}
              {call.provider} ·{' '}
              {call.usage.output_tokens} tokens
            </span>
            {call.tools && (
              <ul className="steps">
                {call.tools.map((used, n) => (
                  <li key={n}>
                    {used.error ? '✗' : '✓'} {used.tool}{' '}
                    <span className="mono">{used.target}</span>
                    {used.error && (
                      <span className="muted"> — {used.error}</span>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </summary>
          {problem(call) && <p>The call failed: {problem(call)}</p>}
          {call.output !== undefined ? (
            <pre className="reply">{call.output || '(empty)'}</pre>
          ) : (
            !problem(call) && <p className="muted">This reply was not kept.</p>
          )}
        </details>
      ))}
    </section>
  );
}
