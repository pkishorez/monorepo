import { Schema } from 'effect';
import { canonicalJson } from './canonical-json.js';
import { fnv1a64 } from './fnv1a.js';

export const BuildId = Schema.NonEmptyString.pipe(Schema.brand('BuildId'));
export type BuildId = typeof BuildId.Type;

export const PrecacheEntry = Schema.Struct({
  url: Schema.String.check(Schema.isStartingWith('/')),
  revision: Schema.NonEmptyString,
});
export type PrecacheEntry = typeof PrecacheEntry.Type;

export const PrecacheList = Schema.Array(PrecacheEntry);
export type PrecacheList = typeof PrecacheList.Type;

export const BUILD_ID_META_NAME = 'web-platform:build-id';
export const BUILT_AT_META_NAME = 'web-platform:built-at';
export const COMMIT_META_NAME = 'web-platform:commit';

export const VIRTUAL_BUILD_MODULE_ID = 'virtual:web-platform/pwa/build';
export const VIRTUAL_CLIENT_MODULE_ID = 'virtual:web-platform/pwa/client';

export const MANIFEST_URL = '/manifest.webmanifest';

export const CACHE_PREFIX = 'web-platform:pwa:';
export const FORMER_CACHE_PREFIX = 'pwa-toolkit:';
const PRECACHE_PREFIX = `${CACHE_PREFIX}precache:`;
const RUNTIME_PREFIX = `${CACHE_PREFIX}runtime:`;

export const precacheCacheName = (buildId: BuildId): string =>
  `${PRECACHE_PREFIX}${buildId}`;

export const runtimeCacheName = (cacheName: string): string =>
  `${RUNTIME_PREFIX}${cacheName}`;

export const isPwaCacheName = (name: string): boolean =>
  name.startsWith(CACHE_PREFIX) || isFormerCacheName(name);
export const isFormerCacheName = (name: string): boolean =>
  name.startsWith(FORMER_CACHE_PREFIX);
export const isPrecacheCacheName = (name: string): boolean =>
  name.startsWith(PRECACHE_PREFIX);
export const isRuntimeCacheName = (name: string): boolean =>
  name.startsWith(RUNTIME_PREFIX) ||
  name.startsWith(`${FORMER_CACHE_PREFIX}runtime:`);

export const computeBuildId = (input: {
  readonly precache: PrecacheList;
  readonly config: unknown;
}): BuildId => {
  const entries = input.precache
    .map((entry) => `${entry.url}\u0000${entry.revision}`)
    .sort();
  return BuildId.make(
    fnv1a64(`${entries.join('\n')}\u0001${canonicalJson(input.config)}`),
  );
};
