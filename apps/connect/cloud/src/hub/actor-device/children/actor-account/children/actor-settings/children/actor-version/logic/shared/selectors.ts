import type { InstanceOf } from '@kestack/kabuki/types';
import type { VersionShape } from './shape.ts';

type Seen = InstanceOf<typeof VersionShape, 'Seen'>['state'];

export type Standing =
  | 'current'
  | 'available'
  | 'reloading'
  | 'downloading'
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
  readonly reload: 'offered' | 'busy' | null;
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

const standingOf = ({ running, live, update }: Seen): Standing => {
  if (update === 'Updating') return 'reloading';
  if (update === 'UpdateReady') return 'available';
  if (live === null) return 'unchecked';
  if (!differ(running.commit, live.commit)) return 'current';
  return update === 'Unsupported' ? 'available' : 'downloading';
};

const momentOf = ({ running, live }: Seen): Moment | null => {
  const deployed =
    live !== null && !differ(running.commit, live.commit)
      ? timeOf(live.at)
      : null;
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
  const standing = standingOf(state);
  return {
    hash: shortHashOf(running.commit),
    moment: momentOf(state),
    live:
      live !== null &&
      live.commit !== null &&
      differ(running.commit, live.commit)
        ? {
            hash: live.commit.slice(0, SHORT_HASH),
            moment: deployedAt(live.at),
          }
        : null,
    standing,
    reload:
      standing === 'available'
        ? 'offered'
        : standing === 'reloading'
          ? 'busy'
          : null,
  };
};
