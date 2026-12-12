import { useState } from 'react';
import type { Answer, Question } from '../api/types';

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
  const [text, setText] = useState('');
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
        <>
          <textarea
            aria-label="Guidance for the agent"
            placeholder="guidance for the agent"
            rows={4}
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
          <p className="muted">
            Do not enter passwords or keys. Your answer goes to the LLM provider
            and stays in the task history, which every viewer can read.
          </p>
          <button
            type="button"
            disabled={!text.trim()}
            onClick={() => onAnswer({ action: 'guide', text: text.trim() })}
          >
            Send guidance
          </button>{' '}
          <button type="button" onClick={() => onAnswer({ action: 'retry' })}>
            Retry
          </button>{' '}
        </>
      ) : (
        <p className="muted">
          This run has used all its tries. To start over, use “Run task”.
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
