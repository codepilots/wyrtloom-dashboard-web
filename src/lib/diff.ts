export type DiffLineKind = 'add' | 'del' | 'hunk' | 'file' | 'same';

export interface DiffLine {
  kind: DiffLineKind;
  text: string;
}

// Label the lines of a unified diff for colouring. It counts the lines each hunk
// announces, because a changed line may itself look like a header: removing
// "-- x" gives "--- x".
export function diffLines(diff: string): DiffLine[] {
  let left = 0; // Lines of the old and new file still to come in this hunk.
  let right = 0;
  const lines = diff.split('\n');
  if (lines[lines.length - 1] === '') lines.pop();
  return lines.map((text) => {
    if (left > 0 || right > 0) {
      if (text.startsWith('+')) {
        right -= 1;
        return { kind: 'add', text };
      }
      if (text.startsWith('-')) {
        left -= 1;
        return { kind: 'del', text };
      }
      // "\\ No newline at end of file" belongs to the line before it.
      if (!text.startsWith('\\')) {
        left -= 1;
        right -= 1;
      }
      return { kind: 'same', text };
    }
    const hunk = /^@@ -\d+(?:,(\d+))? \+\d+(?:,(\d+))? @@/.exec(text);
    if (hunk) {
      left = Number(hunk[1] ?? 1);
      right = Number(hunk[2] ?? 1);
      return { kind: 'hunk', text };
    }
    return { kind: text.startsWith('\\') ? 'same' : 'file', text };
  });
}
