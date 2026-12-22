import type { KabukiSessionSummary } from '@kestack/devtools-kabuki/devtools';
import { sessionsIn } from '../../replica/index.js';
import type { SessionsRead } from '../../replica/index.js';

export type SessionStatus = KabukiSessionSummary['status'];

export const appName = (read: SessionsRead, name: string) =>
  sessionsIn(read).find((session) => session.name === name)?.app ?? null;

export const shownSession = (read: SessionsRead, name: string | null) =>
  sessionsIn(read).find((session) => session.name === name) ?? null;

export type Home = 'loading' | 'none' | 'some' | 'unreachable';

export const home = (read: SessionsRead): Home =>
  read._tag === 'Pending'
    ? 'loading'
    : read._tag === 'Failure' && read.value === null
      ? 'unreachable'
      : sessionsIn(read).length === 0
        ? 'none'
        : 'some';

export const isStale = (read: SessionsRead) =>
  read._tag === 'Failure' && read.value !== null;
