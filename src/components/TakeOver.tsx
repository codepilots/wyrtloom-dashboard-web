import { useEffect, useState } from 'react';
import * as api from '../api/endpoints';
import type { ChangesResponse } from '../api/types';
import { useToken } from '../auth/session-context';
import { errorMessage } from '../lib/errors';
import { Banner } from './Banner';
import { Diff } from './Diff';

// Merged work that is not in a project's folder yet, and the button that puts it there.
// Mount it with the project's name as key.
export function TakeOver({
  name,
  busy,
  onTake,
  onClose,
}: {
  name: string;
  busy: boolean;
  onTake: (commit: string) => void;
  onClose: () => void;
}) {
  const token = useToken();
  const [changes, setChanges] = useState<ChangesResponse | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const found = await api.getWaiting(token, name);
        if (active) setChanges(found);
      } catch (e) {
        if (active) setError(errorMessage(e));
      } finally {
        if (active) setLoaded(true);
      }
    })();
    return () => {
      active = false;
    };
  }, [token, name]);

  return (
    <section className="panel">
      <h3>Merged work for {name}</h3>
      <Banner kind="error" text={error} />
      {!loaded && <p className="muted">Loading…</p>}
      {loaded && !error && !changes && <p>It is all in your folder.</p>}
      {changes && (
        <>
          <Diff text={changes.diff} />
          {changes.truncated && <p>This is too long to show in full.</p>}
          <p className="muted">
            This changes the files in your folder. Files that you changed
            meanwhile are left alone. There is no undo.
          </p>
        </>
      )}
      <div className="row">
        {changes && (
          <button type="button" disabled={busy} onClick={() => onTake(changes.commit)}>
            Put it into my folder
          </button>
        )}
        <button type="button" className="ghost" onClick={onClose}>
          Close
        </button>
      </div>
    </section>
  );
}
