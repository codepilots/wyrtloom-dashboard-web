import { useEffect, useState } from 'react';
import * as api from '../api/endpoints';
import type { Answer, ChangesResponse, Question } from '../api/types';
import { useToken } from '../auth/session-context';
import { diffLines } from '../lib/diff';
import { isAlarming, needsConfirmation, VERDICTS } from '../lib/check';
import { errorMessage } from '../lib/errors';
import { Banner } from './Banner';
import { CheckResult } from './CheckResult';

interface ChangesReviewProps {
  taskId: string;
  question: Question;
  canWrite: boolean;
  busy: boolean;
  onMerge: (confirmed: boolean) => void;
  onAnswer: (answer: Answer) => void;
}

// Look over what an agent changed, and merge it, send it back or throw it away.
// Mount it with the question's id as key: it loads the changes only once.
export function ChangesReview({
  taskId,
  question,
  canWrite,
  busy,
  onMerge,
  onAnswer,
}: ChangesReviewProps) {
  const token = useToken();
  const [changes, setChanges] = useState<ChangesResponse | null>(null);
  const [error, setError] = useState('');
  const [text, setText] = useState('');
  const [asking, setAsking] = useState(false);
  const check = question.changes?.check;
  const harmful = check?.inspected.some(isAlarming);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await api.getChanges(token, taskId);
        if (active) setChanges(res);
      } catch (e) {
        if (active) setError(errorMessage(e));
      }
    })();
    return () => {
      active = false;
    };
  }, [token, taskId]);

  return (
    <fieldset disabled={busy}>
      <legend>Changes to look over</legend>
      <Banner kind="error" text={error} />
      <p className="muted">The agent says:</p>
      <blockquote className="run-text">
        {question.changes?.result || '(nothing)'}
      </blockquote>
      {check && <CheckResult check={check} />}
      {!changes && !error && <p className="muted">Loading the changes…</p>}
      {changes && (
        <>
          <p>
            {changes.files.length === 1
              ? '1 file changes'
              : `${changes.files.length} files change`}
            : <span className="mono">{changes.files.join(', ')}</span>
          </p>
          <pre className="diff" tabIndex={0} aria-label="Changes">
            {diffLines(changes.diff).map((line, i) => (
              <span key={i} className={`diff-${line.kind}`}>
                {line.text + '\n'}
              </span>
            ))}
          </pre>
          {changes.truncated && (
            <p>
              This is too long to show in full. Look at the rest in Git before
              merging: commit <span className="mono">{changes.commit}</span>.
            </p>
          )}
        </>
      )}
      {canWrite && (
        <>
          <p className="muted">
            {check
              ? 'A good check is no proof that this does what you meant. '
              : 'Nothing here has been compiled or tested. '}
            Merging puts it on the branch wyrtloom/main, not on your own
            branches.
          </p>
          {asking && check ? (
            <div role="alert">
              <p>
                <strong>
                  {harmful
                    ? 'This may hold harmful code: see above.'
                    : `The check says: ${VERDICTS[check.verdict].label}.`}
                </strong>{' '}
                Merge it all the same?
              </p>
              <button type="button" onClick={() => onMerge(true)}>
                Yes, merge it
              </button>{' '}
              <button type="button" onClick={() => setAsking(false)}>
                No
              </button>
            </div>
          ) : (
            <button
              type="button"
              disabled={!changes}
              onClick={() =>
                needsConfirmation(check) ? setAsking(true) : onMerge(false)
              }
            >
              Merge
            </button>
          )}
          <p className="muted">Or send it back with what should be different:</p>
          <textarea
            aria-label="What the agent should do differently"
            placeholder="what should be different"
            rows={3}
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
          <button
            type="button"
            disabled={!text.trim()}
            onClick={() => onAnswer({ action: 'guide', text: text.trim() })}
          >
            Send back
          </button>{' '}
          <button type="button" onClick={() => onAnswer({ action: 'stop' })}>
            Discard changes
          </button>
        </>
      )}
    </fieldset>
  );
}
