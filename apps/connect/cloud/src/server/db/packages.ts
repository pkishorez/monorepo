import { Effect, Schema } from 'effect';
import { PACKAGE_FILE, PluginHash } from '@kestack/connect-plugin';
import {
  contentTypeOf,
  IMMUTABLE,
  loadPackage,
  type PackageFileName,
  PackageFileName as FileName,
  type PackageInvalid,
  type ServedFile,
} from '@kestack/connect-plugin/packages';
import type { Bucket, BucketFailed, BucketPage } from './bucket.js';

export const PACKAGES_PREFIX = 'packages/';

export const packageKey = (hash: string, file: PackageFileName) =>
  `${PACKAGES_PREFIX}${hash}/${file}`;

const DELETE_BATCH = 1000;

const isHash = Schema.is(PluginHash);

const isFileName = Schema.is(FileName);

export interface Published {
  readonly hash: string;
  readonly uploaded: ReadonlyArray<PackageFileName>;
}

export interface CloudPackages<R = never> {
  readonly file: (
    hash: string,
    file: string,
  ) => Effect.Effect<ServedFile | null, BucketFailed, R>;
  readonly publish: (
    files: Readonly<Record<string, Uint8Array>>,
  ) => Effect.Effect<Published, PackageInvalid | BucketFailed, R>;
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

export const cloudPackages = <R>(bucket: Bucket<R>): CloudPackages<R> => ({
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
      const uploaded: Array<PackageFileName> = [];
      for (const file of [...order, PACKAGE_FILE] as const) {
        const key = packageKey(loaded.hash, file);
        if (yield* bucket.head(key)) continue;
        yield* bucket.put(key, loaded.files.get(file)!, {
          contentType: contentTypeOf(file),
          cacheControl: IMMUTABLE,
        });
        uploaded.push(file);
      }
      return { hash: loaded.hash, uploaded };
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
