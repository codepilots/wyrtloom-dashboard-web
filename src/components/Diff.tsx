import { diffLines } from '../lib/diff';

// Text from the server, shown as it is.
export function Diff({ text }: { text: string }) {
  return (
    <pre className="diff" tabIndex={0} aria-label="Changes">
      {diffLines(text).map((line, i) => (
        <span key={i} className={`diff-${line.kind}`}>
          {line.text + '\n'}
        </span>
      ))}
    </pre>
  );
}
