import { existsSync, readdirSync, rmSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { Duration, Effect, Layer, Schema } from 'effect';
import { PACKAGE_FILE, PluginHash } from '@kestack/connect-plugin';
import {
  fetchBytes,
  fileUrl,
  type LoadedPackage,
  loadPackage,
  type PackageFileName,
} from '@kestack/connect-plugin/packages';
import type { Release } from '../../../server/rpc/heartbeat/contract/index.js';
import { PackageUnavailable, Packages } from '../contract/index.js';
import { attempt, keepOnce, PARTIAL, readIfThere, touch } from './disk.js';

const UNUSED = Duration.days(1);

const isHash = Schema.is(PluginHash);

const whyNot = (
  plugin: string,
  release: Release,
  error: { readonly _tag: string; readonly message: string },
) => {
  const at = `${plugin} ${release.hash.slice(0, 12)}`;
  switch (error._tag) {
    case 'FetchFailed':
      return `Could not fetch ${at} from ${release.url}: ${error.message}`;
    case 'PackageInvalid':
      return `${at} is not the Package asked for: ${error.message}`;
    case 'CacheFailed':
      return `Could not keep ${at} in the cache: ${error.message}`;
    default:
      return error.message;
  }
};

export const layer = (options: { readonly cache: string }) => {
  const packages = join(options.cache, 'packages');

  const fromFolder = (folder: string) => (file: PackageFileName) =>
    readIfThere(join(folder, file));

  const cached = (loaded: LoadedPackage) =>
    Effect.gen(function* () {
      const path = join(packages, loaded.hash);
      yield* keepOnce(path, loaded.files);
      yield* touch(path);
      return path;
    });

  const inCache = (hash: string) =>
    Effect.gen(function* () {
      const path = join(packages, hash);
      if (!isHash(hash) || !existsSync(join(path, PACKAGE_FILE))) return null;
      return yield* loadPackage(fromFolder(path), hash).pipe(
        Effect.as(path),
        Effect.tap(() => touch(path)),
        Effect.catchTag('PackageInvalid', () =>
          attempt(path, () =>
            rmSync(path, { recursive: true, force: true }),
          ).pipe(Effect.as(null)),
        ),
      );
    });

  const fetched = (release: Release) =>
    Effect.gen(function* () {
      const known = yield* inCache(release.hash);
      if (known !== null) return known;
      const loaded = yield* loadPackage(
        (file) => fetchBytes(fileUrl(release.url, release.hash, file)),
        release.hash,
      );
      return yield* cached(loaded);
    });

  const pruned = (keep: ReadonlyArray<string>) =>
    Effect.gen(function* () {
      if (!existsSync(packages)) return [];
      const kept = new Set(keep);
      const before = Date.now() - Duration.toMillis(UNUSED);
      const removed: Array<string> = [];
      for (const entry of yield* attempt(packages, () =>
        readdirSync(packages),
      )) {
        const path = join(packages, entry);
        const partial = entry.startsWith(PARTIAL);
        if (!partial && (!isHash(entry) || kept.has(entry))) continue;
        const mtime = yield* attempt(path, () => statSync(path).mtimeMs);
        if (mtime > before) continue;
        yield* attempt(path, () =>
          rmSync(path, { recursive: true, force: true }),
        );
        if (!partial) removed.push(entry);
      }
      return removed;
    });

  return Layer.succeed(
    Packages,
    Packages.of({
      package: (plugin, release) =>
        fetched(release).pipe(
          Effect.mapError(
            (error) =>
              new PackageUnavailable({ why: whyNot(plugin, release, error) }),
          ),
        ),
      prune: (keep) => pruned(keep).pipe(Effect.orElseSucceed(() => [])),
    }),
  );
};
