import { Schema } from 'effect';
import { PluginHash } from '@kestack/connect-plugin-contract/shared';

export const RELEASE_LOG_FILE = 'releases.json';

export const LoggedRelease = Schema.Struct({
  hash: PluginHash,
  note: Schema.NonEmptyString.check(Schema.isMaxLength(2000)),
  date: Schema.String.check(Schema.isPattern(/^\d{4}-\d{2}-\d{2}$/)),
});
export type LoggedRelease = typeof LoggedRelease.Type;

export const ReleaseLog = Schema.Array(LoggedRelease);
export type ReleaseLog = typeof ReleaseLog.Type;

export const ReleaseLogJson = Schema.fromJsonString(ReleaseLog);

export const newestLogged = (log: ReleaseLog): LoggedRelease | null =>
  log.at(-1) ?? null;

export const unloggedLine = (
  name: string,
  built: string,
  log: ReleaseLog,
): string | null => {
  const newest = newestLogged(log);
  if (newest !== null && newest.hash === built) return null;
  return newest === null
    ? `${name} has no release yet: run \`ke-connect release -m "<what changed>"\` in its folder, which writes ${built} to its ${RELEASE_LOG_FILE}.`
    : `${name} changed since its last release: it builds to ${built}, and its ${RELEASE_LOG_FILE} ends at ${newest.hash}. Run \`ke-connect release -m "<what changed>"\` in its folder.`;
};
