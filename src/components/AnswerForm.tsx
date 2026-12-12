import type { Answer, Question } from '../api/types';
import { ContinueForm } from './ContinueForm';

interface AnswerFormProps {
  question: Question;
  // Whether the card works on files, so that its parts ought to as well.
  hasFiles: boolean;
  busy: boolean;
  onAnswer: (answer: Answer) => void;
}

function PathList({ label, paths }: { label: string; paths?: string[] }) {
  if (!paths?.length) return null;
  return (
    <div>
      {label}: <span className="mono">{paths.join(', ')}</span>
    </div>
  );
}

// Answer a blocked agent. The buttons are ours; only the question is the agent's.
export function AnswerForm({
  question,
  hasFiles,
  busy,
  onAnswer,
}: AnswerFormProps) {
  return (
    <fieldset disabled={busy}>
      <legend>The agent needs an answer</legend>
      <p className="muted">The agent says:</p>
      <blockquote className="run-text">
        {question.reason || '(no reason given)'}
      </blockquote>
      {question.plan && (
        <>
          <p>
            Approving creates these cards and runs them. Each agent is sent
            exactly the text shown here:
          </p>
          <ol className="plan">
            {question.plan.parts.map((part, i) => (
              <li key={i}>
                <strong>{part.title}</strong>
                <blockquote className="run-text">{part.prompt}</blockquote>
                <PathList label="May change" paths={part.files} />
                {hasFiles && !part.files?.length && (
                  <div>Changes no files: it can only answer in text.</div>
                )}
                <PathList label="May read" paths={part.reads} />
              </li>
            ))}
          </ol>
          <button type="button" onClick={() => onAnswer({ action: 'approve' })}>
            Approve and run {question.plan.parts.length}{' '}
            {question.plan.parts.length === 1 ? 'card' : 'cards'}
          </button>
          <p className="muted">Or ask for something else:</p>
        </>
      )}
      {question.can_retry ? (
        <ContinueForm
          onContinue={(text) =>
            onAnswer(text ? { action: 'guide', text } : { action: 'retry' })
          }
        />
      ) : (
        <p className="muted">
          This run has used all its tries. “Continue” below lets it go on.
        </p>
      )}
      <button type="button" onClick={() => onAnswer({ action: 'skip' })}>
        Skip (mark done)
      </button>{' '}
      <button type="button" onClick={() => onAnswer({ action: 'stop' })}>
        Stop
      </button>
    </fieldset>
  );
}
