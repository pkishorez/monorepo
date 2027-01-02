import { Elapsed } from './elapsed.tsx';
import { STEPS_CLASS } from './styles.ts';

const LONG_ENOUGH_TO_SAY = 1000;

export type StepsProps = {
  /** How many things were done. */
  readonly count: number;
  /** When the first began, in ms since the epoch. */
  readonly since: number;
  /** When the last ended, or null while they go on: the time counts up. */
  readonly until: number | null;
};

/** One quiet line for all that was done between two things a reply says: how many steps, and how long. */
export function Steps({ count, since, until }: StepsProps) {
  return (
    <p className={STEPS_CLASS}>
      {count === 1 ? '1 step' : `${count} steps`}
      {(until === null || until - since >= LONG_ENOUGH_TO_SAY) && (
        <>
          <span className="whitespace-pre"> · </span>
          <Elapsed since={since} until={until} />
        </>
      )}
    </p>
  );
}
