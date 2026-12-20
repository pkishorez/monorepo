import { Schema } from 'effect';

export const BuildId = Schema.NonEmptyString.pipe(Schema.brand('BuildId'));
export type BuildId = typeof BuildId.Type;

export const PrecacheEntry = Schema.Struct({
  url: Schema.String.check(Schema.isStartingWith('/')),
  revision: Schema.NonEmptyString,
  bytes: Schema.Int.check(Schema.isGreaterThanOrEqualTo(0)),
});
export type PrecacheEntry = typeof PrecacheEntry.Type;

export const PrecacheList = Schema.Array(PrecacheEntry);
export type PrecacheList = typeof PrecacheList.Type;

export const BUILD_ID_META_NAME = 'web-platform:build-id';
export const BUILT_AT_META_NAME = 'web-platform:built-at';
export const COMMIT_META_NAME = 'web-platform:commit';

export const VIRTUAL_BUILD_MODULE_ID = 'virtual:kabuki/pwa/build';
export const VIRTUAL_CLIENT_MODULE_ID = 'virtual:kabuki/pwa/client';

export const MANIFEST_URL = '/manifest.webmanifest';

export const CACHE_PREFIX = 'web-platform:pwa:';
export const FORMER_CACHE_PREFIX = 'pwa-toolkit:';
const PRECACHE_PREFIX = `${CACHE_PREFIX}precache:`;
const RUNTIME_PREFIX = `${CACHE_PREFIX}runtime:`;

export const PAGES_CACHE = 'kabuki-pages';

export const precacheCacheName = (buildId: BuildId): string =>
  `${PRECACHE_PREFIX}${buildId}`;

export const runtimeCacheName = (cacheName: string): string =>
  `${RUNTIME_PREFIX}${cacheName}`;

export const isFormerCacheName = (name: string): boolean =>
  name.startsWith(FORMER_CACHE_PREFIX);
export const isPwaCacheName = (name: string): boolean =>
  name.startsWith(CACHE_PREFIX) ||
  isFormerCacheName(name) ||
  name === PAGES_CACHE;
export const isPrecacheCacheName = (name: string): boolean =>
  name.startsWith(PRECACHE_PREFIX);
export const isRuntimeCacheName = (name: string): boolean =>
  name.startsWith(RUNTIME_PREFIX) ||
  name.startsWith(`${FORMER_CACHE_PREFIX}runtime:`);

export const canonicalJson = (value: unknown): string =>
  JSON.stringify(value, (_key, inner: unknown) =>
    inner !== null && typeof inner === 'object' && !Array.isArray(inner)
      ? Object.fromEntries(
          Object.entries(inner).sort(([a], [b]) =>
            a < b ? -1 : a > b ? 1 : 0,
          ),
        )
      : inner,
  );

const OFFSET_BASIS = 0xcbf29ce484222325n;
const PRIME = 0x100000001b3n;
const MASK = 0xffffffffffffffffn;

export const fnv1a64 = (input: string): string => {
  let hash = OFFSET_BASIS;
  for (const byte of new TextEncoder().encode(input)) {
    hash ^= BigInt(byte);
    hash = (hash * PRIME) & MASK;
  }
  return hash.toString(16).padStart(16, '0');
};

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
