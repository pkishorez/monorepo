import { Effect, Schema, Stream } from 'effect';
import { PACKAGE_FILE, PluginHash } from '@kestack/connect-plugin';
import {
  byName,
  contentTypeOf,
  IMMUTABLE,
  type Listing,
  listingOf,
  type Listings,
  ListingsJson,
  loadPackage,
  PackageInvalid,
  RegistryApi,
  type RegistryFile,
  RegistryFileName,
  RegistryUnavailable,
} from '../contract/index.js';
import { type Bucket, BucketFailed, type BucketPage } from './bucket.js';

export const INDEX_KEY = 'index.json';

export const PACKAGES_PREFIX = 'packages/';

export const packageKey = (hash: string, file: RegistryFileName) =>
  `${PACKAGES_PREFIX}${hash}/${file}`;

const INDEX_CACHE = 'no-cache';

const DELETE_BATCH = 1000;

const isHash = Schema.is(PluginHash);

const isFileName = Schema.is(RegistryFileName);

const decodeListings = Schema.decodeUnknownEffect(ListingsJson);

export interface Published {
  readonly hash: string;
  readonly listing: Listing;
  readonly uploaded: ReadonlyArray<RegistryFileName>;
}

export interface CloudRegistry<R = never> {
  readonly list: Effect.Effect<Listings, BucketFailed, R>;
  readonly file: (
    hash: string,
    file: string,
  ) => Effect.Effect<RegistryFile | null, BucketFailed, R>;
  readonly publish: (
    files: Readonly<Record<string, Uint8Array>>,
  ) => Effect.Effect<Published, PackageInvalid | BucketFailed, R>;
  readonly writeIndex: (
    listings: Iterable<Listing>,
  ) => Effect.Effect<void, PackageInvalid | BucketFailed, R>;
  readonly prune: (
    keep: Iterable<string>,
  ) => Effect.Effect<ReadonlyArray<string>, BucketFailed, R>;
}

const keysUnder = <R>(bucket: Bucket<R>, prefix: string) =>
  Effect.gen(function* () {
    const keys: Array<string> = [];
    let cursor: string | null = null;
    do {
      const page: BucketPage = yield* bucket.list(prefix, cursor);
      keys.push(...page.keys);
      cursor = page.cursor;
    } while (cursor !== null);
    return keys;
  });

const hashOfKey = (key: string) =>
  key.slice(PACKAGES_PREFIX.length).split('/')[0] ?? '';

export const cloudRegistry = <R>(bucket: Bucket<R>): CloudRegistry<R> => ({
  list: Effect.gen(function* () {
    const index = yield* bucket.get(INDEX_KEY);
    if (index === null) return [];
    const bytes = yield* index.bytes();
    return yield* decodeListings(new TextDecoder().decode(bytes)).pipe(
      Effect.mapError(
        (error) =>
          new BucketFailed({
            key: INDEX_KEY,
            message: `it is not a list of Packages: ${error.message}`,
          }),
      ),
    );
  }),
  file: (hash, file) =>
    Effect.gen(function* () {
      if (!isHash(hash) || !isFileName(file)) return null;
      const found = yield* bucket.get(packageKey(hash, file));
      if (found === null) return null;
      return {
        body: found.body(),
        size: found.size,
        contentType: contentTypeOf(file),
        cacheControl: IMMUTABLE,
      };
    }),
  publish: (files) =>
    Effect.gen(function* () {
      const loaded = yield* loadPackage((file) =>
        Effect.succeed(Object.hasOwn(files, file) ? files[file]! : null),
      );
      const order = [...loaded.files.keys()].filter(
        (file) => file !== PACKAGE_FILE,
      );
      const uploaded: Array<RegistryFileName> = [];
      for (const file of [...order, PACKAGE_FILE] as const) {
        const key = packageKey(loaded.hash, file);
        if (yield* bucket.head(key)) continue;
        yield* bucket.put(key, loaded.files.get(file)!, {
          contentType: contentTypeOf(file),
          cacheControl: IMMUTABLE,
        });
        uploaded.push(file);
      }
      return {
        hash: loaded.hash,
        listing: listingOf(loaded.package, loaded.hash),
        uploaded,
      };
    }),
  writeIndex: (listings) =>
    Effect.gen(function* () {
      const sorted = byName(listings);
      for (const { name, hash } of sorted)
        if (!(yield* bucket.head(packageKey(hash, PACKAGE_FILE))))
          return yield* new PackageInvalid({
            why: `${name} names ${hash}, which is not published`,
          });
      yield* bucket.put(
        INDEX_KEY,
        new TextEncoder().encode(JSON.stringify(sorted)),
        { contentType: contentTypeOf(INDEX_KEY), cacheControl: INDEX_CACHE },
      );
    }),
  prune: (keep) =>
    Effect.gen(function* () {
      const kept = new Set(keep);
      const doomed = (yield* keysUnder(bucket, PACKAGES_PREFIX)).filter(
        (key) => !kept.has(hashOfKey(key)),
      );
      for (let at = 0; at < doomed.length; at += DELETE_BATCH)
        yield* bucket.delete(doomed.slice(at, at + DELETE_BATCH));
      return [...new Set(doomed.map(hashOfKey))].sort();
    }),
});

export const handlers = <R>(registry: CloudRegistry<R>) =>
  RegistryApi.toLayer({
    List: () =>
      Stream.fromEffect(
        registry.list.pipe(
          Effect.mapError(
            (error) => new RegistryUnavailable({ message: error.message }),
          ),
        ),
      ),
  });
