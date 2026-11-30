import { Effect, Layer, Schema } from 'effect';
import {
  PluginHash,
  PluginName,
  RELEASE_PATH,
  releaseKey,
} from '@kestack/connect/heartbeat';
import { latestOf, type ReleaseLog } from '@kestack/connect/release-log';
import {
  Catalog,
  type CatalogEntries,
  type CatalogEntry,
  type ReleaseFiles,
} from '../contract/index.js';
import { added, instancesOn, pluginsOf, ran, removed } from './instances.js';

const isPluginName = Schema.is(PluginName);
const isPluginHash = Schema.is(PluginHash);

export const releaseFileKey = (name: string, hash: string) =>
  `${RELEASE_PATH.slice(1)}/${releaseKey(name, hash)}`;

export const catalogEntryOf = (
  log: ReleaseLog,
  origin: string,
): CatalogEntry => {
  const { hash, minConnect, about, mcp } = latestOf(log);
  return {
    hash,
    url: `${origin.replace(/\/+$/, '')}/${releaseFileKey(log.name, hash)}`,
    minConnect,
    enabledByDefault: log.enabledByDefault,
    about,
    mcp,
  };
};

const fileFrom =
  (files: ReleaseFiles | undefined) =>
  (name: string, hash: string): Effect.Effect<ReadableStream | null> =>
    files === undefined || !isPluginName(name) || !isPluginHash(hash)
      ? Effect.succeed(null)
      : Effect.map(
          Effect.promise(() => files.get(releaseFileKey(name, hash))),
          (found) => found?.body ?? null,
        );

export const catalogLayer = (options: {
  readonly catalog: CatalogEntries;
  readonly files: ReleaseFiles | undefined;
}) => {
  const { catalog } = options;
  return Layer.succeed(
    Catalog,
    Catalog.of({
      plugins: pluginsOf(catalog),
      instancesOn: (kept) => instancesOn(catalog, kept),
      add: (kept, instance) => added(catalog, kept, instance),
      remove: (kept, at) => removed(catalog, kept, at),
      run: (kept, at, running) => ran(catalog, kept, at, running),
      file: fileFrom(options.files),
    }),
  );
};
