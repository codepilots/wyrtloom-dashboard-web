import { useCallback, useEffect, useState } from 'react';
import * as api from '../api/endpoints';
import { useToken, useSession } from '../auth/session-context';
import { canWriteTasks } from '../auth/token';
import { Banner } from '../components/Banner';
import { ProviderSelect } from '../components/ProviderSelect';
import { SkillSelect } from '../components/SkillSelect';
import { TaskDrawer } from '../components/TaskDrawer';
import { errorMessage } from '../lib/errors';
import { parsePaths } from '../lib/paths';
import { isRunPending } from '../lib/runStatus';
import { hasOwnSkills } from '../lib/skills';
import {
  TASK_STATES,
  type BoardResponse,
  type ProviderInfo,
  type SkillInfo,
  type Task,
} from '../api/types';

// How often to look again while the open task is queued or running.
const RUN_POLL_MS = 2000;

export function Board() {
  const token = useToken();
  const { roles } = useSession();
  const canWrite = canWriteTasks(roles);

  const [board, setBoard] = useState<BoardResponse | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<Task | null>(null);

  // Create-task form state.
  const [newTitle, setNewTitle] = useState('');
  const [newDeps, setNewDeps] = useState('');
  const [projects, setProjects] = useState<string[]>([]);
  const [providers, setProviders] = useState<ProviderInfo[]>([]);
  const [newProvider, setNewProvider] = useState<string | null>(null);
  const [skills, setSkills] = useState<SkillInfo[]>([]);
  const [newSkills, setNewSkills] = useState<string[] | null>(null);
  const [newProject, setNewProject] = useState('');
  const [newFiles, setNewFiles] = useState('');
  const [newReads, setNewReads] = useState('');
  const [createMsg, setCreateMsg] = useState('');
  const [creating, setCreating] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await api.getBoard(token);
      setBoard(res);
      setError('');
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setLoading(false);
    }
  }, [token]);

  // Load on mount / when the token changes. The fetch is inlined (rather than
  // calling `load`) with an `active` guard so a late response after unmount /
  // token change is ignored; all setState calls run after an await, satisfying
  // the effect rules. `load` (no guard) backs the manual Refresh/refresh paths.
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await api.getBoard(token);
        if (active) {
          setBoard(res);
          setError('');
        }
      } catch (e) {
        if (active) setError(errorMessage(e));
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [token]);

  // Without projects or providers to choose from, or with a server that predates them,
  // the form leaves them out.
  useEffect(() => {
    let active = true;
    api.getProjects(token).then(
      (names) => active && setProjects(names),
      () => undefined,
    );
    api.getProviders(token).then(
      (found) => active && setProviders(found),
      () => undefined,
    );
    api.getSkills(token).then(
      (found) => active && setSkills(found.skills),
      () => undefined,
    );
    return () => {
      active = false;
    };
  }, [token]);

  async function onCreate(e: React.FormEvent) {
    e.preventDefault();
    setCreateMsg('');
    setCreating(true);
    try {
      const deps = newDeps
        .split(',')
        .map((d) => d.trim())
        .filter(Boolean);
      const work = newProject
        ? {
            project: newProject,
            files: parsePaths(newFiles),
            reads: parsePaths(newReads),
          }
        : undefined;
      await api.createTask(
        token,
        newTitle.trim(),
        deps,
        work,
        newProvider ?? undefined,
        newSkills ?? undefined,
      );
      setNewSkills(null);
      setNewTitle('');
      setNewFiles('');
      setNewReads('');
      setNewDeps('');
      setCreateMsg('Task created.');
      await load();
    } catch (e) {
      setCreateMsg(errorMessage(e));
    } finally {
      setCreating(false);
    }
  }

  // Refresh the board and, if a task is open in the drawer, refresh its detail.
  const refresh = useCallback(
    async (focusId?: string) => {
      await load();
      if (focusId) {
        try {
          const fresh = await api.getTask(token, focusId);
          // The drawer may have been closed, or moved to another task, meanwhile.
          setSelected((cur) => (cur?.id === focusId ? fresh : cur));
        } catch {
          setSelected((cur) => (cur?.id === focusId ? null : cur));
        }
      }
    },
    [load, token],
  );

  // Follow the open task until its run ends. Each refresh replaces `selected`,
  // which schedules the next one, so requests never overlap.
  useEffect(() => {
    if (!selected || !isRunPending(selected)) return;
    const timer = setTimeout(() => void refresh(selected.id), RUN_POLL_MS);
    return () => clearTimeout(timer);
  }, [selected, refresh]);

  async function openTask(id: string) {
    try {
      const t = await api.getTask(token, id);
      setSelected(t);
    } catch (e) {
      setError(errorMessage(e));
    }
  }

  return (
    <div className="board-view">
      <div className="board-header">
        <h2>Board</h2>
        <button type="button" className="ghost" onClick={() => void load()}>
          Refresh
        </button>
      </div>

      <Banner kind="error" text={error} />

      {canWrite && (
        <form className="create-task" onSubmit={onCreate}>
          <input
            type="text"
            placeholder="New task title"
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            required
          />
          <input
            type="text"
            placeholder="depends_on (comma-separated task IDs)"
            value={newDeps}
            onChange={(e) => setNewDeps(e.target.value)}
          />
          <ProviderSelect
            providers={providers}
            value={newProvider}
            onChange={setNewProvider}
          />
          <SkillSelect
            skills={skills}
            project={newProject || null}
            value={newSkills}
            own={hasOwnSkills(providers, newProvider)}
            onChange={setNewSkills}
          />
          {projects.length > 0 && (
            <select
              aria-label="Project"
              value={newProject}
              onChange={(e) => setNewProject(e.target.value)}
            >
              <option value="">no project files</option>
              {projects.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
          )}
          {newProject && (
            <>
              <input
                type="text"
                aria-label="Files it may change"
                placeholder="may change: src/a.rs, docs/ (. for all)"
                value={newFiles}
                onChange={(e) => setNewFiles(e.target.value)}
              />
              <input
                type="text"
                aria-label="Files it may only read"
                placeholder="may only read (optional)"
                value={newReads}
                onChange={(e) => setNewReads(e.target.value)}
              />
            </>
          )}
          <button type="submit" disabled={creating || !newTitle.trim()}>
            {creating ? 'Creating…' : 'Create task'}
          </button>
          {createMsg && <span className="muted">{createMsg}</span>}
        </form>
      )}

      {loading && !board ? (
        <p className="muted">Loading board…</p>
      ) : (
        <div className="columns">
          {TASK_STATES.map((state) => {
            const tasks = board?.columns[state] ?? [];
            return (
              <section className="column" key={state}>
                <h3>
                  {state} <span className="count">{tasks.length}</span>
                </h3>
                <div className="cards">
                  {tasks.map((t) => (
                    <button
                      type="button"
                      key={t.id}
                      className="card"
                      onClick={() => void openTask(t.id)}
                    >
                      <div className="card-title">{t.title}</div>
                      <div className="card-meta">
                        {t.question && (
                          <span className="tag needs-answer">
                            {t.question.changes
                              ? 'changes to merge'
                              : 'needs an answer'}
                          </span>
                        )}
                        {t.actor && <span className="tag">{t.actor}</span>}
                        {t.waiting_for.length > 0 && (
                          <span className="tag">
                            waiting for {t.waiting_for.length} card
                            {t.waiting_for.length === 1 ? '' : 's'}
                          </span>
                        )}
                        {t.run_when_ready && (
                          <span className="tag">runs when ready</span>
                        )}
                        {t.waiting_for_files && (
                          <span className="tag">waiting for files</span>
                        )}
                        {t.work && (
                          <span className="tag">{t.work.project}</span>
                        )}
                        {t.provider && (
                          <span className="tag">{t.provider}</span>
                        )}
                        {t.skills?.length === 0 && <span className="tag">no skills</span>}
                        {(t.skills ?? []).map((name) => (
                          <span className="tag" key={name}>
                            skill: {name}
                          </span>
                        ))}
                        {t.parent && <span className="tag">part</span>}
                        {t.depends_on.length > 0 && (
                          <span className="tag">
                            {t.depends_on.length} dep
                            {t.depends_on.length === 1 ? '' : 's'}
                          </span>
                        )}
                      </div>
                      {t.block_reason && (
                        <div className="card-block">
                          Blocked: {t.block_reason.reason}
                        </div>
                      )}
                    </button>
                  ))}
                  {tasks.length === 0 && (
                    <p className="muted empty">No tasks</p>
                  )}
                </div>
              </section>
            );
          })}
        </div>
      )}

      {selected && (
        <TaskDrawer
          key={selected.id}
          task={selected}
          board={Object.values(board?.columns ?? {}).flat()}
          providers={providers}
          skills={skills}
          canWrite={canWrite}
          onOpen={(id) => void openTask(id)}
          onClose={() => setSelected(null)}
          onChanged={() => refresh(selected.id)}
        />
      )}
    </div>
  );
}
