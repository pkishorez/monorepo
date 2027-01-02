import { AndElapsed } from './elapsed.tsx';
import { STEPS_CLASS } from './styles.ts';

export type StepsProps = {
  /** How many things were done. */
  readonly count: number;
  /** When the first began, in ms since the epoch, or null to say no time. */
  readonly since: number | null;
  /** When the last ended, or null while they go on: the time counts up. */
  readonly until: number | null;
};

/** One quiet line for all that was done between two things a reply says: how many steps, and how long. */
export function Steps({ count, since, until }: StepsProps) {
  return (
    <p className={STEPS_CLASS}>
      <span>{count === 1 ? '1 step' : `${count} steps`}</span>
      <AndElapsed since={since} until={until} />
    </p>
  );
}
