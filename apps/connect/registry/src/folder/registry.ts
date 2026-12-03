import { existsSync, readdirSync, rmSync, statSync } from 'node:fs';
import { join } from 'node:path';
import {
  Context,
  Data,
  Duration,
  Effect,
  Layer,
  Schema,
  Semaphore,
  Stream,
  SubscriptionRef,
} from 'effect';
import {
  PACKAGE_FILE,
  PluginHash,
  PluginName,
  type PluginPackage,
} from '@kestack/connect-plugin';
import {
  contentTypeOf,
  type FetchFailed,
  fetchBytes,
  type FetchOptions,
  fileUrl,
  IMMUTABLE,
  type Listing,
  listingOf,
  type Listings,
  loadPackage,
  type LoadedPackage,
  PackageInvalid,
  readPackage,
  RegistryApi,
  type RegistryFile,
  type RegistryFileName,
  sameListings,
  verify,
} from '../contract/index.js';
import {
  attempt,
  keepOnce,
  PARTIAL,
  readIfThere,
  RegistryFailed,
  replaceWith,
  touch,
} from './disk.js';
import { EMPTY, makeScanner, type Scan } from './scan.js';

export class NameReserved extends Data.TaggedError('NameReserved')<{
  readonly name: string;
}> {
  override get message() {
    return `${this.name} is the name of an official Plugin`;
  }
}

export class NotInRegistry extends Data.TaggedError('NotInRegistry')<{
  readonly name: string;
}> {
  override get message() {
    return `${this.name} is not in the registry`;
  }
}

export type AddSource = { readonly path: string } | { readonly url: string };

export interface CachedPackage {
  readonly hash: string;
  readonly path: string;
  readonly package: PluginPackage;
}

export interface FolderOptions {
  readonly folder: string;
  readonly cache: string;
  readonly reserved?: Effect.Effect<ReadonlySet<string>>;
  readonly every?: Duration.Input;
}

export class ComputerRegistry extends Context.Service<
  ComputerRegistry,
  {
    readonly folder: string;
    readonly list: Effect.Effect<Listings, RegistryFailed>;
    readonly watch: Stream.Stream<Listings>;
    readonly add: (
      source: AddSource,
    ) => Effect.Effect<
      Listing,
      PackageInvalid | NameReserved | FetchFailed | RegistryFailed
    >;
    readonly remove: (name: string) => Effect.Effect<boolean, RegistryFailed>;
    readonly file: (
      hash: string,
      file: RegistryFileName,
    ) => Effect.Effect<RegistryFile | null, RegistryFailed>;
    readonly snapshot: (
      name: string,
    ) => Effect.Effect<
      CachedPackage,
      NotInRegistry | NameReserved | PackageInvalid | RegistryFailed
    >;
    readonly fetchPackage: (
      base: string,
      hash: string,
      options?: FetchOptions,
    ) => Effect.Effect<
      CachedPackage,
      FetchFailed | PackageInvalid | RegistryFailed
    >;
    readonly prune: (
      keep: Iterable<string>,
      options?: { readonly olderThan?: Duration.Input },
    ) => Effect.Effect<ReadonlyArray<string>, RegistryFailed>;
  }
>()('ConnectRegistry/ComputerRegistry') {}

const EVERY = Duration.seconds(3);

const PRUNE_AFTER = Duration.hours(1);

const isName = Schema.is(PluginName);

const isHash = Schema.is(PluginHash);

const fromFolder = (folder: string) => (file: RegistryFileName) =>
  readIfThere(join(folder, file));

const make = (options: FolderOptions) =>
  Effect.gen(function* () {
    const { folder } = options;
    const packages = join(options.cache, 'packages');
    const reserved = options.reserved ?? Effect.succeed(new Set<string>());
    const scanner = makeScanner(folder);
    const state = yield* SubscriptionRef.make<Scan>(EMPTY);
    const writing = yield* Semaphore.make(1);

    const rescan = Effect.gen(function* () {
      const next = yield* scanner(yield* reserved);
      const before = yield* SubscriptionRef.get(state);
      for (const [name, why] of next.skipped)
        if (before.skipped.get(name) !== why)
          yield* Effect.logWarning(`Registry skipped ${name}: ${why}`);
      yield* SubscriptionRef.set(state, next);
      return next;
    }).pipe(writing.withPermits(1));

    const refuseReserved = (name: string) =>
      Effect.flatMap(reserved, (names) =>
        names.has(name) ? Effect.fail(new NameReserved({ name })) : Effect.void,
      );

    const cached = (loaded: LoadedPackage) =>
      Effect.gen(function* () {
        const path = join(packages, loaded.hash);
        yield* keepOnce(path, loaded.files);
        yield* touch(path);
        return { hash: loaded.hash, path, package: loaded.package };
      });

    const inCache = (hash: string) =>
      Effect.gen(function* () {
        const path = join(packages, hash);
        if (!isHash(hash) || !existsSync(join(path, PACKAGE_FILE))) return null;
        return yield* loadPackage(fromFolder(path), hash).pipe(
          Effect.map((loaded) => ({ hash, path, package: loaded.package })),
          Effect.tap(() => touch(path)),
          Effect.catchTag('PackageInvalid', () =>
            attempt(path, () =>
              rmSync(path, { recursive: true, force: true }),
            ).pipe(Effect.as(null)),
          ),
        );
      });

    const loadFrom = (source: AddSource) =>
      'path' in source
        ? loadPackage(fromFolder(source.path))
        : loadPackage((file) =>
            fetchBytes(
              file === PACKAGE_FILE
                ? source.url
                : new URL(file, source.url).href,
            ),
          );

    const served = (
      at: string,
      hash: string,
      file: RegistryFileName,
    ): Effect.Effect<RegistryFile | null, RegistryFailed> =>
      Effect.gen(function* () {
        const manifest = yield* readIfThere(join(at, PACKAGE_FILE));
        if (manifest === null) return null;
        yield* verify(manifest, hash, PACKAGE_FILE);
        const expected =
          file === PACKAGE_FILE
            ? hash
            : (yield* readPackage(manifest)).files[file];
        if (expected === undefined) return null;
        const bytes =
          file === PACKAGE_FILE ? manifest : yield* readIfThere(join(at, file));
        if (bytes === null) return null;
        yield* verify(bytes, expected, file);
        return {
          body: bytes,
          size: bytes.byteLength,
          contentType: contentTypeOf(file),
          cacheControl: IMMUTABLE,
        } satisfies RegistryFile;
      }).pipe(Effect.catchTag('PackageInvalid', () => Effect.succeed(null)));

    const scanned = rescan.pipe(
      Effect.catch((error) =>
        Effect.logWarning(`Registry scan failed: ${error.message}`),
      ),
    );
    yield* scanned;
    yield* scanned.pipe(
      Effect.delay(options.every ?? EVERY),
      Effect.forever,
      Effect.forkScoped,
    );

    return ComputerRegistry.of({
      folder,
      list: Effect.map(rescan, (scan) => scan.listings),
      watch: SubscriptionRef.changes(state).pipe(
        Stream.map((scan) => scan.listings),
        Stream.changesWith(sameListings),
      ),
      add: (source) =>
        Effect.gen(function* () {
          const loaded = yield* loadFrom(source);
          const { name } = loaded.package;
          yield* refuseReserved(name);
          yield* replaceWith(join(folder, name), loaded.files).pipe(
            writing.withPermits(1),
          );
          yield* rescan;
          return listingOf(loaded.package, loaded.hash);
        }),
      remove: (name) =>
        Effect.gen(function* () {
          const path = join(folder, name);
          if (!isName(name) || !existsSync(path)) return false;
          yield* attempt(path, () =>
            rmSync(path, { recursive: true, force: true }),
          ).pipe(writing.withPermits(1));
          yield* rescan;
          return true;
        }),
      file: (hash, file) =>
        Effect.gen(function* () {
          if (!isHash(hash)) return null;
          const scan = yield* SubscriptionRef.get(state);
          const inRegistry = scan.folders.get(hash);
          if (inRegistry !== undefined) {
            const found = yield* served(inRegistry, hash, file);
            if (found !== null) return found;
          }
          const path = join(packages, hash);
          const found = yield* served(path, hash, file);
          if (found !== null) yield* touch(path);
          return found;
        }),
      snapshot: (name) =>
        Effect.gen(function* () {
          const at = join(folder, name);
          if (!isName(name) || !existsSync(join(at, PACKAGE_FILE)))
            return yield* new NotInRegistry({ name });
          yield* refuseReserved(name);
          const loaded = yield* loadPackage(fromFolder(at));
          if (loaded.package.name !== name)
            return yield* new PackageInvalid({
              why: `${name}/${PACKAGE_FILE} names it ${JSON.stringify(loaded.package.name)}, not its folder's name`,
            });
          return yield* cached(loaded);
        }),
      fetchPackage: (base, hash, fetchOptions) =>
        Effect.gen(function* () {
          const known = yield* inCache(hash);
          if (known !== null) return known;
          const loaded = yield* loadPackage(
            (file) => fetchBytes(fileUrl(base, hash, file), fetchOptions),
            hash,
          );
          return yield* cached(loaded);
        }),
      prune: (keep, pruneOptions) =>
        Effect.gen(function* () {
          if (!existsSync(packages)) return [];
          const kept = new Set(keep);
          const before =
            Date.now() -
            Duration.toMillis(
              Duration.fromInputUnsafe(pruneOptions?.olderThan ?? PRUNE_AFTER),
            );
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
        }),
    });
  });

export const layer = (options: FolderOptions) =>
  Layer.effect(ComputerRegistry, make(options));

export const handlers = RegistryApi.toLayer(
  Effect.gen(function* () {
    const registry = yield* ComputerRegistry;
    return { List: () => registry.watch };
  }),
);
