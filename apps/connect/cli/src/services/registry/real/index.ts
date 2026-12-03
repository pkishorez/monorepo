import { Context, Duration, Effect, Layer, Option, Ref, Stream } from 'effect';
import { RegistryClient } from '@kestack/connect-registry';
import {
  ComputerRegistry,
  layer as folderLayer,
} from '@kestack/connect-registry/folder';
import type { Release } from '../../../server/rpc/heartbeat/contract/index.js';
import {
  PackageUnavailable,
  Registry,
  RegistryRefused,
} from '../contract/index.js';

const CATALOG_WITHIN = Duration.seconds(5);

const UNUSED = Duration.days(1);

const NONE: ReadonlySet<string> = new Set();

export const catalogNames = (cloud: string) =>
  Effect.flatMap(RegistryClient, (client) => Stream.runHead(client.list)).pipe(
    Effect.provide(RegistryClient.layer(cloud)),
    Effect.map(
      Option.match({
        onNone: () => NONE,
        onSome: (listings): ReadonlySet<string> =>
          new Set(listings.map(({ name }) => name)),
      }),
    ),
    Effect.timeoutOrElse({
      duration: CATALOG_WITHIN,
      orElse: () => Effect.succeed(NONE),
    }),
    Effect.orElseSucceed(() => NONE),
  );

const isLocal = (release: Release) => release.url.startsWith('file:');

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
    case 'RegistryFailed':
      return `Could not keep ${at} in the cache: ${error.message}`;
    default:
      return error.message;
  }
};

export const layer = (options: {
  readonly folder: string;
  readonly cache: string;
  readonly cloud: string;
}) =>
  Layer.effect(
    Registry,
    Effect.gen(function* () {
      const answered = yield* Ref.make<ReadonlySet<string>>(NONE);
      const catalog = yield* Ref.make<ReadonlySet<string>>(NONE);
      const reserved = Effect.map(
        Effect.all([Ref.get(answered), Ref.get(catalog)]),
        ([listed, official]): ReadonlySet<string> =>
          new Set([...listed, ...official]),
      );
      const context = yield* Layer.build(
        folderLayer({ folder: options.folder, cache: options.cache, reserved }),
      );
      const registry = Context.get(context, ComputerRegistry);
      const readCatalog = Effect.flatMap(catalogNames(options.cloud), (names) =>
        names.size === 0 ? Effect.void : Ref.set(catalog, names),
      );
      yield* Effect.forkScoped(readCatalog);
      return Registry.of({
        locals: registry.watch,
        reserve: (names) => Ref.set(answered, new Set(names)),
        add: (source) =>
          readCatalog.pipe(
            Effect.andThen(registry.add(source)),
            Effect.mapError(
              (error) => new RegistryRefused({ why: error.message }),
            ),
          ),
        remove: (name) =>
          registry
            .remove(name)
            .pipe(
              Effect.mapError(
                (error) => new RegistryRefused({ why: error.message }),
              ),
            ),
        file: (hash, file) =>
          registry.file(hash, file).pipe(Effect.orElseSucceed(() => null)),
        package: (plugin, release) =>
          isLocal(release)
            ? registry.snapshot(plugin).pipe(
                Effect.mapError(
                  (error) =>
                    new PackageUnavailable({
                      why: whyNot(plugin, release, error),
                    }),
                ),
                Effect.flatMap((cached) =>
                  cached.hash === release.hash
                    ? Effect.succeed(cached.path)
                    : Effect.fail(
                        new PackageUnavailable({
                          why: `${plugin} changed in the registry while it started; it starts again at its new hash`,
                        }),
                      ),
                ),
              )
            : registry.fetchPackage(release.url, release.hash).pipe(
                Effect.map((cached) => cached.path),
                Effect.mapError(
                  (error) =>
                    new PackageUnavailable({
                      why: whyNot(plugin, release, error),
                    }),
                ),
              ),
        prune: (keep) =>
          registry
            .prune(keep, { olderThan: UNUSED })
            .pipe(Effect.orElseSucceed(() => [])),
      });
    }),
  );
