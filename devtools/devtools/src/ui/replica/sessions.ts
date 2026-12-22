import type { KabukiSessionSummary } from '@kestack/devtools-kabuki/devtools';
import type { ReplicaResult } from '@kestack/replica-toolkit';

export type SessionsRead = ReplicaResult<{
  readonly sessions: ReadonlyArray<KabukiSessionSummary>;
}>;

export interface SeenSessions {
  readonly data?: { readonly sessions?: { readonly value: SessionsRead } };
}

const PENDING: SessionsRead = { _tag: 'Pending' };

export const sessionsRead = ({ data }: SeenSessions): SessionsRead =>
  data?.sessions?.value ?? PENDING;

const NONE: ReadonlyArray<KabukiSessionSummary> = [];

export const sessionsIn = (read: SessionsRead) =>
  read._tag === 'Pending' ? NONE : (read.value?.sessions ?? NONE);
