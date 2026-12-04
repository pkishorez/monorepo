import { Equal } from 'effect';
import type { ListedComputer } from './report.js';

const SEEN_ANY_TIME = 0;

export const sameComputers = (
  a: ReadonlyArray<ListedComputer>,
  b: ReadonlyArray<ListedComputer>,
) =>
  a.length === b.length &&
  a.every((each, index) =>
    Equal.equals(
      { ...each, lastSeen: SEEN_ANY_TIME },
      { ...b[index]!, lastSeen: SEEN_ANY_TIME },
    ),
  );
