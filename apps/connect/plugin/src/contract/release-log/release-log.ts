import { Schema } from 'effect';
import { PluginHash, PluginName } from '../shared/index.js';
import { belowMinimum } from './versions.js';

export const Version = Schema.String.check(
  Schema.isPattern(/^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/),
);

const Line = Schema.Trim.check(Schema.isMinLength(1));

export const LoggedRelease = Schema.Struct({
  hash: PluginHash,
  line: Line,
  minConnect: Version,
  about: Line,
  mcp: Schema.Boolean,
});
export type LoggedRelease = typeof LoggedRelease.Type;

export const ReleaseLog = Schema.Struct({
  name: PluginName,
  enabledByDefault: Schema.Boolean,
  releases: Schema.NonEmptyArray(LoggedRelease),
});
export type ReleaseLog = typeof ReleaseLog.Type;

export const ReleaseLogJson = Schema.fromJsonString(ReleaseLog);

export const latestOf = (log: ReleaseLog): LoggedRelease =>
  log.releases[log.releases.length - 1]!;

export type MinConnect =
  | { readonly minConnect: string }
  | { readonly refused: string };

const isVersion = Schema.is(Version);

export const minConnectFor = (given: {
  readonly log: ReleaseLog | null;
  readonly asked: string | null;
  readonly connect: string;
}): MinConnect => {
  const { asked, connect } = given;
  const previous = given.log === null ? null : latestOf(given.log).minConnect;
  if (asked !== null && !isVersion(asked))
    return {
      refused: `--min-connect ${asked} is not a version such as 0.12.0`,
    };
  if (asked !== null && previous !== null && belowMinimum(asked, previous))
    return {
      refused: `--min-connect ${asked} is older than the Release before it needs, ${previous}: a minConnect only goes up`,
    };
  const minConnect = asked ?? previous ?? connect;
  return belowMinimum(connect, minConnect)
    ? {
        refused: `minConnect ${minConnect} is newer than ke-connect itself, ${connect}: release that ke-connect first`,
      }
    : { minConnect };
};
