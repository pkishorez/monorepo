import { Schema } from 'effect';
import { PluginHash, PluginName } from '../shared/index.js';
import { belowMinimum } from './versions.js';

export const SemVer = Schema.String.check(
  Schema.isPattern(/^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/),
);

const Line = Schema.Trim.check(Schema.isMinLength(1));

export const LoggedVersion = Schema.Struct({
  hash: PluginHash,
  line: Line,
  minCli: SemVer,
  about: Line,
  mcp: Schema.Boolean,
});
export type LoggedVersion = typeof LoggedVersion.Type;

export const VersionLog = Schema.Struct({
  name: PluginName,
  enabledByDefault: Schema.Boolean,
  versions: Schema.NonEmptyArray(LoggedVersion),
});
export type VersionLog = typeof VersionLog.Type;

export const VersionLogJson = Schema.fromJsonString(VersionLog);

const OldLoggedRelease = Schema.Struct({
  hash: PluginHash,
  line: Line,
  minConnect: SemVer,
  about: Line,
  mcp: Schema.Boolean,
});

const OldReleaseLog = Schema.Struct({
  name: PluginName,
  enabledByDefault: Schema.Boolean,
  releases: Schema.NonEmptyArray(OldLoggedRelease),
});

const OldReleaseLogJson = Schema.fromJsonString(OldReleaseLog);

export const versionLogFromReleaseLog = (json: string): VersionLog => {
  const old = Schema.decodeUnknownSync(OldReleaseLogJson)(json);
  const [first, ...rest] = old.releases.map(
    ({ minConnect, ...release }): LoggedVersion => ({
      ...release,
      minCli: minConnect,
    }),
  );
  return {
    name: old.name,
    enabledByDefault: old.enabledByDefault,
    versions: [first!, ...rest],
  };
};

export const latestOf = (log: VersionLog): LoggedVersion =>
  log.versions[log.versions.length - 1]!;

export type MinCli = { readonly minCli: string } | { readonly refused: string };

const isSemVer = Schema.is(SemVer);

export const minCliFor = (given: {
  readonly log: VersionLog | null;
  readonly asked: string | null;
  readonly cli: string;
}): MinCli => {
  const { asked, cli } = given;
  const previous = given.log === null ? null : latestOf(given.log).minCli;
  if (asked !== null && !isSemVer(asked))
    return {
      refused: `--min-cli ${asked} is not a version such as 0.12.0`,
    };
  if (asked !== null && previous !== null && belowMinimum(asked, previous))
    return {
      refused: `--min-cli ${asked} is older than the Version before it needs, ${previous}: a Minimum CLI only goes up`,
    };
  const minCli = asked ?? previous ?? cli;
  return belowMinimum(cli, minCli)
    ? {
        refused: `Minimum CLI ${minCli} is newer than the CLI itself, ${cli}: publish that CLI first`,
      }
    : { minCli };
};
