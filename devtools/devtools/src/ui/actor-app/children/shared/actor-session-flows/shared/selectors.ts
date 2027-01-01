import { sessionsIn, sessionsRead } from '../../../../../replica/index.js';
import type { SeenSessions } from '../../../../../replica/index.js';

interface Seen extends SeenSessions {
  readonly props?: { readonly name: string };
}

export type Showing =
  | 'connecting'
  | 'open'
  | 'reconnecting'
  | 'gone'
  | 'unreachable';

export const showing = (seen: Seen): Showing => {
  const read = sessionsRead(seen);
  if (read._tag === 'Pending') return 'connecting';
  if (read._tag === 'Failure' && read.value === null) return 'unreachable';
  const mine = sessionsIn(read).find(({ name }) => name === seen.props?.name);
  if (mine === undefined) return 'gone';
  return mine.status === 'Connected' ? 'open' : 'reconnecting';
};

export const isThere = (now: Showing) =>
  now === 'open' || now === 'reconnecting';
