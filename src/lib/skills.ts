import type { ProviderInfo, RunCounts, SkillInfo, SkillNeed, SkillVersion } from '../api/types';
import type { DiffLine } from './diff';

// The server's limit for one card.
export const MAX_CHOSEN = 3;

const NEEDS: Record<string, string> = {
  shell: 'commands in a terminal',
  network: 'the network',
  other_files: 'files outside the project',
  scripts: 'running its own scripts',
  secrets: 'keys or passwords',
  tools: 'tools of other products',
};

export function needText(need: SkillNeed): string {
  const what = NEEDS[need.kind] ?? need.kind;
  return need.which.length ? `${what} (${need.which.join(', ')})` : what;
}

// What agents here cannot do, so that such a skill may only help in part.
export function fitText(needs: SkillNeed[]): string {
  if (needs.length === 0) return 'Nothing special';
  const names = (stated: boolean) => [
    ...new Set(needs.filter((n) => n.stated === stated).map((n) => NEEDS[n.kind] ?? n.kind)),
  ];
  const stated = names(true);
  const found = names(false).filter((n) => !stated.includes(n));
  return [
    stated.length ? `Needs ${stated.join(', ')}` : '',
    found.length ? `Seems to need ${found.join(', ')}` : '',
  ]
    .filter(Boolean)
    .join('. ');
}

export function stateText(s: SkillInfo): string {
  if (!s.on) return 'Off';
  if (!s.current) return s.waiting ? 'Waits for your yes' : 'Not accepted';
  return s.waiting ? 'In use. A new version waits' : 'In use';
}

// Those that a card may be given now. `project`: the card's, if any.
export function choosable(skills: SkillInfo[], project: string | null): SkillInfo[] {
  return skills.filter(
    (s) =>
      s.on &&
      s.current !== null &&
      (s.projects.length === 0 || (project !== null && s.projects.includes(project))),
  );
}

// The choice after ticking or unticking one. None at all: nobody has chosen.
export function toggled(chosen: string[] | null, name: string): string[] | null {
  const now = chosen ?? [];
  const next = now.includes(name) ? now.filter((n) => n !== name) : [...now, name];
  return next.length ? next : null;
}

// Agents with skills of their own get none of ours.
export function hasOwnSkills(providers: ProviderInfo[], id: string | null): boolean {
  return providers.find((p) => p.id === id)?.own_skills ?? false;
}

export function choiceText(chosen: string[] | null): string {
  if (chosen === null) return 'Skills: the agent may look for one';
  return chosen.length ? `Skills: ${chosen.join(', ')}` : 'Skills: none';
}

// In words, such as "2 good, 1 bad".
export function countsText(c: RunCounts): string {
  const parts = [
    [c.good, 'good'],
    [c.mixed, 'with help'],
    [c.bad, 'bad'],
    [c.unknown, 'not judged'],
  ] as const;
  const told = parts.filter(([n]) => n > 0).map(([n, what]) => `${n} ${what}`);
  return told.length ? told.join(', ') : 'none yet';
}

const ENDINGS: Record<string, string> = {
  merged: 'merged',
  merged_despite: 'merged against advice',
  finished: 'done, with nothing to merge',
  skipped: 'skipped',
  rejected: 'changes thrown away',
  anew: 'started over',
  broken: 'started over without an answer to judge',
};

export const endingText = (ending: string) => ENDINGS[ending] ?? ending;

export const shortSum = (checksum: string) => checksum.slice(0, 8);

export function versionTitle(v: SkillVersion, current: string | null): string {
  if (v.checksum === current) return 'In use';
  return { waiting: 'Waits for a yes', accepted: 'Used before', refused: 'Refused' }[v.standing];
}

// Longest text whose changes are worked out here.
const MAX_LINES = 1500;

// What changed from one text to another, or null if they are too long for that.
export function changedLines(before: string, after: string): DiffLine[] | null {
  const a = before.split('\n');
  const b = after.split('\n');
  if (a.length > MAX_LINES || b.length > MAX_LINES) return null;
  // Length of the longest common rest from each pair of lines.
  const rest = Array.from({ length: a.length + 1 }, () => new Uint16Array(b.length + 1));
  for (let i = a.length - 1; i >= 0; i--) {
    for (let j = b.length - 1; j >= 0; j--) {
      rest[i][j] = a[i] === b[j] ? rest[i + 1][j + 1] + 1 : Math.max(rest[i + 1][j], rest[i][j + 1]);
    }
  }
  const lines: DiffLine[] = [];
  let [i, j] = [0, 0];
  while (i < a.length || j < b.length) {
    if (i < a.length && j < b.length && a[i] === b[j]) {
      lines.push({ kind: 'same', text: `  ${a[i]}` });
      i++;
      j++;
    } else if (j >= b.length || (i < a.length && rest[i + 1][j] >= rest[i][j + 1])) {
      lines.push({ kind: 'del', text: `- ${a[i++]}` });
    } else {
      lines.push({ kind: 'add', text: `+ ${b[j++]}` });
    }
  }
  return lines;
}
