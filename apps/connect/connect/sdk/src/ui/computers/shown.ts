import { shownComputers } from './computers.ts';
import type { AppComputers, Computer } from './computers.ts';

/** Whether more than one Computer is shown, so each row says which it is on. */
export const hasManyComputers = (computers: AppComputers | null): boolean =>
  shownComputers(computers).length > 1;

/** The Computers shown that can be reached now: where something new may go. */
export const reachableComputers = (
  computers: AppComputers | null,
): ReadonlyArray<Computer> =>
  shownComputers(computers).filter(({ reachable }) => reachable);

/** Where something new goes: the Computer picked, or the first, of those that can be reached. */
export const computerForNew = (
  computers: AppComputers | null,
  picked: string | null,
): string | null => {
  const open = reachableComputers(computers);
  const there = open.find(({ computerId }) => computerId === picked);
  return (there ?? open[0])?.computerId ?? null;
};

/** What to say when no Computer shown can be reached. */
export const awayLine = (computers: AppComputers | null): string => {
  const names = shownComputers(computers).map(({ name }) => name);
  return names.length === 0
    ? 'No Computer runs this App'
    : `${new Intl.ListFormat('en').format(names)} can’t be reached`;
};

/**
 * How the changes of one row stand, for a `Saving`: `queued` while its
 * Computer is away, and `failed` once it refused one and nothing else waits.
 */
export const howSaved = (
  changes: ReadonlyArray<{ readonly status: string }>,
  computer: Pick<Computer, 'reachable'>,
): 'saved' | 'sending' | 'queued' | 'failed' => {
  if (changes.some(({ status }) => status === 'queued' || status === 'pending'))
    return computer.reachable ? 'sending' : 'queued';
  return changes.some(({ status }) => status === 'failed') ? 'failed' : 'saved';
};
