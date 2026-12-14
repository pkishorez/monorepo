import type { InstanceOf } from '@kestack/kabuki/types';
import type { VersionShape } from './shape.ts';

type Seen = InstanceOf<typeof VersionShape, 'Seen'>['state'];

export type Standing =
  | 'current'
  | 'downloading'
  | 'reloading'
  | 'next'
  | 'unchecked';

export interface Moment {
  readonly verb: 'Deployed' | 'Built';
  readonly at: number;
}

export interface VersionRows {
  readonly hash: string | null;
  readonly moment: Moment | null;
  readonly live: {
    readonly hash: string;
    readonly moment: Moment | null;
  } | null;
  readonly standing: Standing;
}

const HASH = /^[0-9a-f]{7,40}$/;

const SHORT_HASH = 7;

const shortHashOf = (commit: string | null) =>
  commit === null ? null : commit.slice(0, SHORT_HASH);

const timeOf = (at: string | null) => {
  if (at === null) return null;
  const parsed = Date.parse(at);
  return Number.isNaN(parsed) ? null : parsed;
};

const differ = (one: string | null, other: string | null) =>
  one !== null &&
  other !== null &&
  HASH.test(one) &&
  HASH.test(other) &&
  !one.startsWith(other) &&
  !other.startsWith(one);

const sameApp = ({ running, live }: Seen) =>
  live !== null && running.id !== null && running.id === live.id;

const isBehind = (seen: Seen) =>
  !sameApp(seen) &&
  seen.live !== null &&
  differ(seen.running.commit, seen.live.commit);

const standingOf = (seen: Seen): Standing => {
  const { live, update } = seen;
  if (update === 'Updating') return 'reloading';
  if (update === 'UpdateReady') return 'next';
  if (live === null) return 'unchecked';
  if (!isBehind(seen)) return 'current';
  return update === 'Unsupported' ? 'next' : 'downloading';
};

const momentOf = (seen: Seen): Moment | null => {
  const { running, live } = seen;
  const deployed = live !== null && !isBehind(seen) ? timeOf(live.at) : null;
  if (deployed !== null) return { verb: 'Deployed', at: deployed };
  const built = timeOf(running.at);
  return built === null ? null : { verb: 'Built', at: built };
};

const deployedAt = (at: string | null): Moment | null => {
  const time = timeOf(at);
  return time === null ? null : { verb: 'Deployed', at: time };
};

export const versionRowsOf = (state: Seen): VersionRows => {
  const { running, live } = state;
  return {
    hash: shortHashOf(
      sameApp(state) ? (live?.commit ?? running.commit) : running.commit,
    ),
    moment: momentOf(state),
    live:
      live !== null && live.commit !== null && isBehind(state)
        ? {
            hash: live.commit.slice(0, SHORT_HASH),
            moment: deployedAt(live.at),
          }
        : null,
    standing: standingOf(state),
  };
};
