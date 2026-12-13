import type { Answered, Check, Inspected, Place } from '../api/types';

// What to call each verdict, and how it looks. "Not checked" never looks like a pass.
export const VERDICTS: Record<Check['verdict'], { label: string; kind: string }> = {
  Good: { label: 'Good', kind: 'good' },
  Weak: { label: 'Weak', kind: 'weak' },
  Failing: { label: 'Failing', kind: 'bad' },
  NotChecked: { label: 'Not checked', kind: 'bad' },
};

// Harmful, or possibly so and not even asked for.
export function isAlarming(i: Inspected): boolean {
  return i.danger === 'clear' || (i.danger === 'possible' && i.needed === 'no');
}

// What a person has to accept knowingly before merging, in words. The server decides the
// same for itself.
export function holds(
  check: Check | null | undefined,
  answers: Answered[] = [],
): string[] {
  const found: string[] = [];
  if (check?.inspected.some(isAlarming)) {
    found.push('This may hold harmful code: see above.');
  } else if (
    check?.verdict === 'Failing' ||
    (check?.verdict === 'NotChecked' && !check.optional)
  ) {
    found.push(`The check says: ${VERDICTS[check.verdict].label}.`);
  }
  for (const a of answers) {
    if (a.stand === 'object') found.push(`${a.listener} objects.`);
    if (a.stand === 'missing' && a.required)
      found.push(`${a.listener} gave no answer, and it is needed.`);
  }
  return found;
}

// The answers worth reading, the gravest first, and what to call each.
export function shown(answers: Answered[] = []): [Answered, string, string][] {
  const kinds: [Answered['stand'], string, string][] = [
    ['object', 'Objects', 'bad'],
    ['missing', 'No answer', 'bad'],
    ['concern', 'Concern', 'weak'],
    ['pass', 'Fine', 'good'],
  ];
  return kinds.flatMap(([stand, label, kind]) =>
    answers
      .filter((a) => a.stand === stand)
      .map((a): [Answered, string, string] => [a, label, kind]),
  );
}

export function placeText(p: Place): string {
  return p.first === p.last
    ? `${p.path}:${p.first}`
    : `${p.path}:${p.first}-${p.last}`;
}

// The numbers worth a glance, as [name, value] pairs.
export function numbers(check: Check): [string, string][] {
  const m = check.measured;
  if (!m) return [];
  const out: [string, string][] = [
    [
      'Tests',
      `${m.passed} passed, ${m.failed.length} failed` +
        (m.skipped.length ? `, ${m.skipped.length} skipped` : '') +
        (m.passed_before == null ? '' : ` (before: ${m.passed_before} passed)`),
    ],
  ];
  if (m.lines) out.push(['Changed lines run', `${m.lines_run} of ${m.lines}`]);
  if (m.faults || m.faults_left_out) {
    const left = m.faults_left_out ? `, ${m.faults_left_out} not tried` : '';
    out.push(['Planted faults caught', `${m.caught} of ${m.faults}${left}`]);
  }
  if (m.new_tests_need_change != null) {
    out.push([
      'New tests that fail without the change',
      `${m.new_tests_need_change} of ${m.new_tests}`,
    ]);
  }
  if (m.coverage != null) {
    const before =
      m.coverage_before == null ? '' : ` (before: ${m.coverage_before}%)`;
    out.push(['Project covered by tests', `${m.coverage}%${before}`]);
  }
  return out;
}

export interface Section {
  title: string;
  items: string[];
  alarm?: boolean;
}

// Everything it found, the most serious first. The texts are a model's or a test's.
export function findings(check: Check): Section[] {
  const m = check.measured;
  const inspected = (wanted: (i: Inspected) => boolean) =>
    check.inspected
      .filter(wanted)
      .map((i) => `${placeText(i.place)}: ${i.does} ${i.why}`);
  // At most one fault for each line: more are not read.
  const faults = (m?.missed ?? []).filter(
    (f, i, all) =>
      all.findIndex((o) => o.path === f.path && o.line === f.line) === i,
  );
  const explained = (path: string, line: number) =>
    check.explained.some((e) => e.path === path && e.line === line);
  const sections: Section[] = [
    { title: 'Could do harm, says a second look', items: inspected(isAlarming), alarm: true },
    { title: 'Failing tests', items: (m?.failed ?? []).map((f) => `${f.test}${f.before ? ' (also before the change)' : ''}\n${f.why}`) },
    { title: 'Tests gone or skipped that passed before', items: m?.lost ?? [] },
    { title: 'Tests that do not come out the same twice', items: m?.unsteady ?? [] },
    { title: 'Could do harm in some cases', items: inspected((i) => i.danger === 'possible' && !isAlarming(i)) },
    {
      title: 'Not needed for the request, or unclear',
      items: check.inspected
        .filter((i) => i.needed !== 'yes' && i.danger === 'none')
        .map((i) => `${placeText(i.place)}: ${i.why}`),
    },
    { title: 'Calls worth a look', items: (m?.risky ?? []).map((r) => `${r.path}:${r.line} ${r.what}`) },
    { title: 'Untested code that nobody inspected', items: check.uninspected.map((p) => `${placeText(p)}${check.uninspected_why ? `: ${check.uninspected_why}` : ''}`) },
    { title: 'Changed code that no test runs', items: (m?.not_run ?? []).map(placeText) },
    { title: 'Faults that no test noticed', items: faults.filter((f) => !explained(f.path, f.line)).map((f) => `${f.path}:${f.line} ${f.was} → ${f.now}`) },
    { title: 'Explained by the agent', items: check.explained.map((e) => `${e.path}:${e.line} ${e.why}`) },
    { title: 'Tests that check nothing', items: m?.unchecked ?? [] },
    { title: 'Ways through the code that no test takes', items: m?.branches ?? [] },
    { title: 'Changed files that could not be measured', items: check.unmeasured },
    { title: 'Warnings', items: m?.warnings ?? [] },
  ];
  return sections.filter((s) => s.items.length > 0);
}
