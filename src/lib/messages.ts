import type { ListenInfo, Listening, TopicInfo } from '../api/types';

// What a person can choose for a listener, in words.
export function choicesOf(l: ListenInfo): [Listening, string][] {
  return l.answers
    ? [
        ['off', 'Not allowed'],
        ['on', 'May answer'],
        ['required', 'Must answer'],
      ]
    : [
        ['off', 'Not allowed'],
        ['on', 'Allowed'],
      ];
}

export function stateOf(l: ListenInfo): string {
  return choicesOf(l).find(([state]) => state === l.state)?.[1] ?? l.state;
}

// How a message is sent, and what happens if nobody answers.
export function kindOf(t: TopicInfo): string {
  if (t.waits_minutes === null) return 'Announcement';
  const time = t.waits_minutes === 1 ? '1 minute' : `${t.waits_minutes} minutes`;
  return `Checkpoint: waits ${time} for answers, then ${t.silence_holds ? 'holds the work' : 'goes on'}`;
}
