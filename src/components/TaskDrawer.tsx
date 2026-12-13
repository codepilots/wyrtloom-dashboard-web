import { useState } from 'react';
import * as api from '../api/endpoints';
import { useToken } from '../auth/session-context';
import { ApiError } from '../api/client';
import { AnswerForm } from './AnswerForm';
import { Banner } from './Banner';
import { ChangesReview } from './ChangesReview';
import { ContinueForm } from './ContinueForm';
import { ModelReplies } from './ModelReplies';
import { ProviderSelect } from './ProviderSelect';
import { SkillSelect } from './SkillSelect';
import { WishForm } from './WishForm';
import { errorMessage } from '../lib/errors';
import {
  canCancel,
  canContinue,
  canRequestRun,
  hasOpenDependencies,
  runStatus,
} from '../lib/runStatus';
import { hasOwnSkills } from '../lib/skills';
import {
  TASK_STATES,
  type Answer,
  type ProviderInfo,
  type SkillInfo,
  type Task,
  type TaskState,
} from '../api/types';

interface TaskDrawerProps {
  task: Task;
  // Every card on the board, to name the related ones.
  board: Task[];
  providers: ProviderInfo[];
  skills: SkillInfo[];
  canWrite: boolean;
  onOpen: (id: string) => void;
  onClose: () => void;
  onChanged: () => void | Promise<void>;
}

function blockedByText(b: Task['block_reason']): string {
  if (!b) return '';
  if ('Human' in b.blocked_by) return `human: ${b.blocked_by.Human}`;
  return `dependency: ${b.blocked_by.Dependency}`;
}

export function TaskDrawer({
  task,
  board,
  providers,
  skills,
  canWrite,
  onOpen,
  onClose,
  onChanged,
}: TaskDrawerProps) {
  const token = useToken();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [to, setTo] = useState<TaskState>(task.state);
  const [reason, setReason] = useState('');
  const [blockReason, setBlockReason] = useState('');
  // Optional prompt for a run; blank means the task's title.
  const [execPrompt, setExecPrompt] = useState('');
  const status = runStatus(task);
  const mustWait = hasOpenDependencies(task, board);
  const parts = board.filter((t) => t.parent === task.id);

  function cardLink(id: string) {
    const card = board.find((t) => t.id === id);
    return (
      <div key={id}>
        <button type="button" className="link" onClick={() => onOpen(id)}>
          {card?.title ?? id}
        </button>{' '}
        {card && <span className="muted">{card.state}</span>}
      </div>
    );
  }

  async function run(action: () => Promise<unknown>) {
    setError('');
    setBusy(true);
    try {
      await action();
      await onChanged();
    } catch (e) {
      setError(errorMessage(e));
      // A conflict means the task has moved on, so show what it is now.
      if (e instanceof ApiError && e.status === 409) await onChanged();
    } finally {
      setBusy(false);
    }
  }

  function answer(answer: Answer) {
    const questionId = task.question!.id;
    void run(() => api.answerTask(token, task.id, questionId, answer));
  }

  return (
    <div className="drawer-backdrop" onClick={onClose}>
      <aside
        className="drawer"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-label="Task detail"
      >
        <div className="drawer-head">
          <h2>{task.title}</h2>
          <button type="button" className="ghost" onClick={onClose}>
            Close
          </button>
        </div>

        <dl className="detail">
          <dt>ID</dt>
          <dd className="mono">{task.id}</dd>
          <dt>State</dt>
          <dd>{task.state}</dd>
          <dt>Actor</dt>
          <dd>{task.actor ?? '—'}</dd>
          {(task.provider || providers.length > 1) && (
            <>
              <dt>Provider</dt>
              <dd>
                {canWrite ? (
                  <ProviderSelect
                    providers={providers}
                    value={task.provider ?? null}
                    disabled={busy || task.state === 'Running'}
                    onChange={(id) =>
                      void run(() => api.chooseProvider(token, task.id, id))
                    }
                  />
                ) : (
                  (task.provider ?? 'usual')
                )}
              </dd>
            </>
          )}
          {(task.skills || (canWrite && skills.length > 0)) && (
            <>
              <dt>Skills</dt>
              <dd>
                {canWrite ? (
                  <SkillSelect
                    skills={skills}
                    project={task.work?.project ?? null}
                    value={task.skills ?? null}
                    own={hasOwnSkills(providers, task.provider ?? null)}
                    disabled={busy || task.state === 'Running'}
                    onChange={(names) =>
                      void run(() => api.chooseSkills(token, task.id, names))
                    }
                  />
                ) : (
                  task.skills?.join(', ') || 'none'
                )}
              </dd>
            </>
          )}
          <dt>Created</dt>
          <dd>{task.created_at}</dd>
          <dt>Depends on</dt>
          <dd>
            {task.depends_on.length === 0
              ? '—'
              : task.depends_on.map(cardLink)}
          </dd>
          {task.parent && (
            <>
              <dt>Part of</dt>
              <dd>{cardLink(task.parent)}</dd>
            </>
          )}
          {parts.length > 0 && (
            <>
              <dt>Split into</dt>
              <dd>{parts.map((t) => cardLink(t.id))}</dd>
            </>
          )}
          {task.work && (
            <>
              <dt>Project</dt>
              <dd>{task.work.project}</dd>
              <dt>May change</dt>
              <dd className="mono">
                {task.work.files.join(', ') || '—'}
                {task.holds_files && (
                  <span className="muted"> (in use by this card)</span>
                )}
              </dd>
              {task.work.reads.length > 0 && (
                <>
                  <dt>May read</dt>
                  <dd className="mono">{task.work.reads.join(', ')}</dd>
                </>
              )}
            </>
          )}
          {task.waiting_for_files && (
            <>
              <dt>Files used by</dt>
              <dd>{cardLink(task.waiting_for_files)}</dd>
            </>
          )}
          {task.block_reason && (
            <>
              <dt>Block</dt>
              <dd>
                {task.block_reason.reason}{' '}
                <span className="muted">
                  ({blockedByText(task.block_reason)})
                </span>
              </dd>
            </>
          )}
          {task.prompt && (
            <>
              <dt>Prompt</dt>
              <dd className="run-text">{task.prompt}</dd>
            </>
          )}
          {task.result !== null && (
            <>
              <dt>Result</dt>
              <dd className="run-text">{task.result || '(empty)'}</dd>
            </>
          )}
        </dl>
        {status && (
          <p className="muted" role="status">
            {status}
          </p>
        )}

        <h3>History</h3>
        {task.history.length === 0 ? (
          <p className="muted">No history.</p>
        ) : (
          <ol className="history">
            {task.history.map((h, i) => (
              <li key={i}>
                <span className="hist-states">
                  {h.from} → {h.to}
                </span>
                <span className="muted">
                  {' '}
                  by {h.actor} at {h.at}
                </span>
                {h.reason && <div className="hist-reason">{h.reason}</div>}
              </li>
            ))}
          </ol>
        )}

        {canWrite && (
          <ModelReplies
            key={task.id}
            taskId={task.id}
            version={`${task.history.length}`}
            running={task.state === 'Running'}
            openLast={task.state === 'Blocked' && !task.question?.changes}
          />
        )}

        {task.question?.changes && (
          <>
            <Banner kind="error" text={error} />
            <ChangesReview
              key={task.question.id}
              taskId={task.id}
              question={task.question}
              canWrite={canWrite}
              busy={busy}
              onMerge={(confirmed) => {
                const questionId = task.question!.id;
                void run(() =>
                  api.mergeTask(token, task.id, questionId, confirmed),
                );
              }}
              onAnswer={answer}
            />
          </>
        )}

        {canWrite ? (
          <div className="actions">
            {!task.question?.changes && <Banner kind="error" text={error} />}

            {task.question?.wish && (
              <WishForm
                key={`wish-${task.question.id}`}
                wish={task.question.wish}
                project={task.work?.project ?? null}
                busy={busy}
                onUse={(name) => {
                  const questionId = task.question!.id;
                  void run(async () => {
                    await api.chooseSkills(token, task.id, [name]);
                    await api.answerTask(token, task.id, questionId, { action: 'retry' });
                  });
                }}
              />
            )}

            {task.question && !task.question.changes && (
              <AnswerForm
                key={task.question.id}
                question={task.question}
                hasFiles={!!task.work?.files.length}
                busy={busy}
                onAnswer={answer}
              />
            )}

            {canContinue(task) && (
              <fieldset disabled={busy}>
                <legend>Continue</legend>
                <p className="muted">
                  The agent goes on from where it left off, with the same
                  conversation{task.work ? ' and any changes it has made' : ''}.
                </p>
                <ContinueForm
                  key={task.history.length}
                  onContinue={(text) =>
                    void run(() => api.continueTask(token, task.id, text))
                  }
                />
              </fieldset>
            )}

            {canCancel(task) && (
              <fieldset disabled={busy}>
                <legend>{task.state === 'Running' ? 'Stop' : 'Cancel'}</legend>
                {task.waiting_for.length > 0 && (
                  <p className="muted">
                    This also cancels the cards below it that have not started.
                    One that is running finishes first.
                  </p>
                )}
                {task.state === 'Running' && (
                  <p className="muted">
                    It stops after the current model call. Changes made so far
                    are kept, and you can let it go on later.
                  </p>
                )}
                <button
                  type="button"
                  onClick={() => void run(() => api.cancelTask(token, task.id))}
                >
                  {task.waiting_for.length > 0 || task.state === 'Running'
                    ? 'Stop this card'
                    : 'Cancel run'}
                </button>
              </fieldset>
            )}

            <fieldset disabled={busy || !canRequestRun(task)}>
              <legend>Execute</legend>
              {canContinue(task) && canRequestRun(task) && !task.question && (
                <p className="muted">
                  This starts over and forgets the conversation so far.
                </p>
              )}
              {task.question && (
                <p className="muted">
                  {task.question.changes
                    ? 'This starts over and drops the changes above.'
                    : 'This starts over and drops the agent’s question.'}
                </p>
              )}
              {task.waiting_for.length > 0 && (
                <p className="muted">
                  This starts over and cancels the cards it is waiting for.
                </p>
              )}
              <input
                type="text"
                placeholder="prompt (blank = task title)"
                value={execPrompt}
                onChange={(e) => setExecPrompt(e.target.value)}
              />
              <button
                type="button"
                onClick={() =>
                  void run(() =>
                    api.executeTask(
                      token,
                      task.id,
                      execPrompt.trim() || undefined,
                      mustWait,
                    ),
                  )
                }
              >
                {mustWait ? 'Run when its dependencies are done' : 'Run task'}
              </button>
            </fieldset>

            <fieldset disabled={busy}>
              <legend>Transition</legend>
              <select
                value={to}
                onChange={(e) => setTo(e.target.value as TaskState)}
              >
                {TASK_STATES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
              <input
                type="text"
                placeholder="reason (optional)"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
              />
              <button
                type="button"
                onClick={() =>
                  void run(() =>
                    api.transitionTask(token, task.id, to, reason || undefined),
                  )
                }
              >
                Apply transition
              </button>
            </fieldset>

            <fieldset disabled={busy}>
              <legend>Claim</legend>
              <button
                type="button"
                onClick={() => void run(() => api.claimTask(token, task.id))}
              >
                Claim task
              </button>
            </fieldset>

            <fieldset disabled={busy}>
              <legend>Block</legend>
              <input
                type="text"
                placeholder="block reason"
                value={blockReason}
                onChange={(e) => setBlockReason(e.target.value)}
              />
              <button
                type="button"
                disabled={!blockReason.trim()}
                onClick={() =>
                  void run(() =>
                    api.blockTask(token, task.id, blockReason.trim()),
                  )
                }
              >
                Block task
              </button>
            </fieldset>
          </div>
        ) : (
          <p className="muted">
            Read-only: your role does not permit task actions.
          </p>
        )}
      </aside>
    </div>
  );
}
