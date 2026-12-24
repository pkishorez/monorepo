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

/** The Message `ChangeFailed`, with why an App's server or the replica refused a change. */
export const changeFailed = (
  error:
    | { readonly _tag: 'Refused'; readonly why: string }
    | { readonly _tag: 'ReplicaMutationError'; readonly message: string },
) => ({
  _tag: 'ChangeFailed' as const,
  why: error._tag === 'Refused' ? error.why : error.message,
});
