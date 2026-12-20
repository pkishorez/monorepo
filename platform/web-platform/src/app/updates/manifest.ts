import { Schema } from 'effect';

/** Where the site serves its manifest. */
export const MANIFEST_PATH = '/__manifest.json';

const Count = Schema.Int.check(Schema.isGreaterThanOrEqualTo(0));

/** A file of the bundle: its path on the site, its sha256 in hex, and its size. */
export const ManifestFile = Schema.Struct({
  path: Schema.String.check(Schema.isStartingWith('/')),
  sha256: Schema.String.check(Schema.isPattern(/^[0-9a-f]{64}$/)),
  bytes: Count,
});
export type ManifestFile = typeof ManifestFile.Type;

/**
 * `/__manifest.json`, which the build writes: the version the site serves.
 *
 * `app` is the app's id, `version` the Build ID the service worker carries,
 * `builtAt` when it was built (ISO 8601), and `files` every file the version
 * needs offline. `plugins` names each native plugin the version uses, with
 * its version: a native app built with plugins that do not fit it needs an
 * update from the store first.
 */
export const AppManifest = Schema.Struct({
  app: Schema.String,
  version: Schema.NonEmptyString,
  builtAt: Schema.String,
  files: Schema.Array(ManifestFile),
  plugins: Schema.Record(Schema.String, Schema.String),
});
export type AppManifest = typeof AppManifest.Type;
