import { describe, expect, it } from 'vitest';
import { diffLines } from './diff';
import { parsePaths } from './paths';

const kinds = (diff: string) => diffLines(diff).map((l) => l.kind);

describe('diffLines', () => {
  it('labels headers, hunks and changes', () => {
    const diff =
      'diff --git a/x b/x\n--- a/x\n+++ b/x\n@@ -1,2 +1,2 @@ fn\n same\n-old\n+new\n';
    expect(kinds(diff)).toEqual([
      'file',
      'file',
      'file',
      'hunk',
      'same',
      'del',
      'add',
    ]);
  });

  it('is not fooled by changed lines that look like headers', () => {
    const diff =
      '--- a/x\n+++ b/x\n@@ -1 +1 @@\n--- a/y\n\\ No newline at end of file\n+++ b/y\ndiff --git a/z b/z';
    expect(kinds(diff)).toEqual([
      'file',
      'file',
      'hunk',
      'del',
      'same',
      'add',
      'file',
    ]);
  });

  it('loses no text', () => {
    const diff = '@@ -1,2 +1,2 @@\n\n-a\n+b';
    expect(
      diffLines(diff)
        .map((l) => l.text)
        .join('\n'),
    ).toBe(diff);
  });
});

describe('parsePaths', () => {
  it('splits on commas and new lines, but not on spaces', () => {
    expect(parsePaths(' src/a.rs, my file ,\n\ndocs/')).toEqual([
      'src/a.rs',
      'my file',
      'docs/',
    ]);
  });
});
