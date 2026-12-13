import { useEffect, useState } from 'react';
import * as api from '../api/endpoints';
import type { Question } from '../api/types';
import { useSession, useToken } from '../auth/session-context';
import { isAdmin } from '../auth/token';
import { choosable } from '../lib/skills';
import { useAsyncLoad } from '../lib/useAsyncLoad';
import { SkillDetail } from './SkillDetail';
import { SkillSearch } from './SkillSearch';

// An agent asks for a skill. Find one, accept it, and let the card go on with it.
export function WishForm({
  wish,
  project,
  busy,
  onUse,
}: {
  wish: NonNullable<Question['wish']>;
  project: string | null;
  busy: boolean;
  onUse: (name: string) => void;
}) {
  const token = useToken();
  const admin = isAdmin(useSession().roles);
  const { data: checks, reload: lookAgain } = useAsyncLoad(() => api.getSkillChecks(token).catch(() => null), [token]);
  const { data, reload } = useAsyncLoad(() => api.getSkills(token), [token, checks?.done]);
  const [open, setOpen] = useState<string | null>(null);
  const [picked, setPicked] = useState('');
  // A check of what was taken in may end while it is being read.
  const watching = open !== null && checks?.on === true;
  useEffect(() => {
    if (!watching) return;
    const timer = setInterval(() => void lookAgain(), 3000);
    return () => clearInterval(timer);
  });
  const offered = choosable(data?.skills ?? [], project);
  const name = offered.some((s) => s.name === picked) ? picked : '';

  return (
    <fieldset className="wish" disabled={busy}>
      <legend>The agent asks for a skill</legend>
      <blockquote className="run-text">
        {wish.does}
        {'\n\n'}
        {wish.why}
      </blockquote>
      {offered.length > 0 && (
        <div className="row">
          <select aria-label="Skill for this card" value={name} onChange={(e) => setPicked(e.target.value)}>
            <option value="">one that is in use here</option>
            {offered.map((s) => (
              <option key={s.name} value={s.name}>
                {s.name}
              </option>
            ))}
          </select>
          <button type="button" disabled={!name} onClick={() => onUse(name)}>
            Go on with this skill
          </button>
        </div>
      )}
      {admin ? (
        <>
          <p>{offered.length > 0 ? 'Or look' : 'Look'} for one. The agent suggests these words. Take out what nobody outside should see:</p>
          <SkillSearch
            words={wish.search}
            held={data?.skills ?? []}
            onTaken={(taken) => {
              setOpen(taken);
              setPicked(taken);
              void reload();
            }}
          />
          {open && (
            <>
              <p>Read it, and accept it if it is good. Then you can let the card go on with it, above.</p>
              <SkillDetail key={open} name={open} admin projects={[]} checked={checks?.on ? checks.done : null} onChanged={() => void reload()} />
            </>
          )}
        </>
      ) : (
        <p className="muted">An Admin can look for one on the web.</p>
      )}
      <p className="muted">To let it go on without a skill, use “Continue” below. It does not ask again.</p>
    </fieldset>
  );
}
