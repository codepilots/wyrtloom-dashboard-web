import { useState } from 'react';
import type { Answer, Question } from '../api/types';

interface AnswerFormProps {
  question: Question;
  busy: boolean;
  onAnswer: (answer: Answer) => void;
}

// Answer a blocked agent. The buttons are ours; only the question is the agent's.
export function AnswerForm({ question, busy, onAnswer }: AnswerFormProps) {
  const [text, setText] = useState('');
  return (
    <fieldset disabled={busy}>
      <legend>The agent needs an answer</legend>
      <p className="muted">The agent says:</p>
      <blockquote className="run-text">
        {question.reason || '(no reason given)'}
      </blockquote>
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
