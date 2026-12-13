import type { SkillInfo } from '../api/types';
import { choiceText, choosable, MAX_CHOSEN, toggled } from '../lib/skills';

// Choose skills for a card. Only worth showing if there are any.
export function SkillSelect({
  skills,
  project,
  value,
  own,
  disabled,
  onChange,
}: {
  skills: SkillInfo[];
  project: string | null;
  value: string[] | null;
  // Whether the card's agent has skills of its own.
  own: boolean;
  disabled?: boolean;
  onChange: (names: string[] | null) => void;
}) {
  const chosen = value ?? [];
  const offered = choosable(skills, project);
  const gone = chosen.filter((name) => !offered.some((s) => s.name === name));
  if (offered.length === 0 && gone.length === 0) return null;
  const full = chosen.length >= MAX_CHOSEN;
  return (
    <details className="skill-select">
      <summary>{choiceText(value)}</summary>
      {own && <p className="muted">This agent has skills of its own, so it gets none from here.</p>}
      <fieldset disabled={disabled}>
        <legend className="muted">
          At most {MAX_CHOSEN}. Fewer work better. If you tick nothing, one may be picked for the card, and an agent that works on files may look for one itself.
        </legend>
        <label className="check-line">
          <input
            type="checkbox"
            checked={value !== null && value.length === 0}
            onChange={(e) => onChange(e.target.checked ? [] : null)}
          />
          <span>No skills for this card</span>
        </label>
        {offered.map((s) => (
          <label key={s.name} className="check-line" title={s.description}>
            <input
              type="checkbox"
              checked={chosen.includes(s.name)}
              disabled={full && !chosen.includes(s.name)}
              onChange={() => onChange(toggled(value, s.name))}
            />
            <span>
              {s.name} <span className="muted">about {s.tokens} tokens</span>
            </span>
          </label>
        ))}
        {gone.map((name) => (
          <label key={name} className="check-line">
            <input type="checkbox" checked onChange={() => onChange(toggled(value, name))} />
            <span>
              {name} <span className="muted">cannot be used here now</span>
            </span>
          </label>
        ))}
      </fieldset>
    </details>
  );
}
