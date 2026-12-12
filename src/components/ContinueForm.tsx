import { useState } from 'react';

interface ContinueFormProps {
  // The guidance, or nothing if none was given.
  onContinue: (text?: string) => void;
}

// Let an agent go on with its conversation, told something more or not.
export function ContinueForm({ onContinue }: ContinueFormProps) {
  const [text, setText] = useState('');
  const guidance = text.trim();
  return (
    <>
      <textarea
        aria-label="Guidance for the agent"
        placeholder="guidance for the agent (optional)"
        rows={4}
        value={text}
        onChange={(e) => setText(e.target.value)}
      />
      <p className="muted">
        Do not enter passwords or keys. What you write goes to the LLM provider
        and stays in the task history, which every viewer can read.
      </p>
      <button type="button" onClick={() => onContinue(guidance || undefined)}>
        {guidance ? 'Continue with this guidance' : 'Continue'}
      </button>{' '}
    </>
  );
}
