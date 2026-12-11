import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { Duration, Effect, Layer, Schema } from 'effect';
import {
  loadPackage,
  localVersion,
  PACKAGE_FILE,
  type PluginPackage,
  PluginPackageJson,
  type PluginSource,
  TABLES_FILE,
} from '@kestack/connect-protocol/package';
import {
  type Release,
  Releases,
  ReleaseUnavailable,
} from '../contract/index.js';
import { attempt, keepOnce, readIfThere } from './disk.js';
import { folderOf, hashOf, cliBuild } from './folder.js';
import { gitHub } from './github.js';
import { pack, unpack } from './tar.js';

const CHECK_EVERY = Duration.minutes(10);

const unavailable = (why: string) => new ReleaseUnavailable({ why });

const readAll = (folder: string) =>
  attempt(
    folder,
    () =>
      new Map(
        readdirSync(folder, { recursive: true, withFileTypes: true })
          .filter((entry) => entry.isFile())
          .map((entry) => {
            const path = join(entry.parentPath, entry.name);
            return [
              relative(folder, path).split(sep).join('/'),
              new Uint8Array(readFileSync(path)),
            ] as const;
          }),
      ),
  );

export const packFolder = (folder: string) =>
  Effect.flatMap(readAll(folder), (files) =>
    attempt(folder, () => pack(files)),
  );

const decodePackage = Schema.decodeUnknownEffect(PluginPackageJson);

const releaseIn = (folder: string, plugin: string, version: string) =>
  Effect.gen(function* () {
    const manifest = yield* readIfThere(join(folder, PACKAGE_FILE));
    if (manifest === null) return null;
    const pkg: PluginPackage = yield* decodePackage(
      new TextDecoder().decode(manifest),
    );
    const tables = yield* readIfThere(join(folder, TABLES_FILE));
    return {
      version,
      folder,
      title: pkg.title ?? plugin,
      reach: pkg.reach ?? null,
      ...(pkg.takesLinks === true ? { takesLinks: true } : {}),
      ...(pkg.checks === true ? { checks: true } : {}),
      ...(pkg.runs === undefined ? {} : { runs: pkg.runs }),
      minCli: pkg.minCli,
      tables: tables === null ? null : new TextDecoder().decode(tables),
    } satisfies Release;
  });

const whyOf = (error: { readonly _tag: string; readonly message: string }) =>
  error._tag === 'ReleaseUnavailable'
    ? (error as ReleaseUnavailable).why
    : error.message;

export const layer = (options: ReleasesOptions) =>
  Layer.sync(Releases, () => {
    const github = gitHub({
      fetch: options.fetch ?? globalThis.fetch,
      checkEvery: Duration.toMillis(
        Duration.fromInputUnsafe(options.checkEvery ?? CHECK_EVERY),
      ),
      now: options.now ?? Date.now,
    });
    const build = options.build ?? cliBuild;
    const placeOf = (plugin: string, version: string) =>
      join(options.packages, plugin, version);

    const kept = (folder: string, files: ReadonlyMap<string, Uint8Array>) =>
      Effect.gen(function* () {
        const loaded = yield* loadPackage((file) =>
          Effect.succeed(files.get(file) ?? null),
        );
        yield* keepOnce(folder, files);
        return loaded.package;
      });

    const keptRelease = (plugin: string, version: string) =>
      Effect.flatMap(
        releaseIn(placeOf(plugin, version), plugin, version),
        (found) =>
          found === null
            ? Effect.fail(unavailable(`${plugin} ${version} was not kept`))
            : Effect.succeed(found),
      );

    const named = (plugin: string, pkg: PluginPackage) =>
      pkg.name === plugin
        ? Effect.void
        : Effect.fail(
            unavailable(`its plugin.json names ${pkg.name}, not ${plugin}`),
          );

    const fromGitHub = (
      plugin: string,
      source: Extract<PluginSource, { readonly _tag: 'GitHub' }>,
    ) =>
      Effect.gen(function* () {
        const picked = yield* github.newest(
          source.owner,
          source.repo,
          source.plugin,
        );
        const folder = placeOf(plugin, picked.version);
        if (!existsSync(join(folder, PACKAGE_FILE))) {
          const bytes = yield* github.download(picked);
          const files = yield* Effect.try({
            try: () => unpack(bytes),
            catch: (cause) =>
              unavailable(
                `${plugin} ${picked.version} is not a Package: ${cause instanceof Error ? cause.message : String(cause)}`,
              ),
          });
          yield* named(plugin, yield* kept(folder, files));
        }
        return yield* keptRelease(plugin, picked.version);
      });

    const fromFolder = (plugin: string, path: string) =>
      Effect.gen(function* () {
        const root = folderOf(path);
        const hash = yield* attempt(root, () => hashOf(root));
        const version = localVersion(hash);
        const folder = placeOf(plugin, version);
        if (!existsSync(join(folder, PACKAGE_FILE))) {
          yield* Effect.log(`Building ${plugin} from ${root}`);
          const out = yield* build(root);
          yield* named(plugin, yield* kept(folder, yield* readAll(out)));
        }
        return yield* keptRelease(plugin, version);
      });

    return Releases.of({
      newest: (plugin, source) =>
        (source._tag === 'GitHub'
          ? fromGitHub(plugin, source)
          : fromFolder(plugin, source.path)
        ).pipe(Effect.mapError((error) => unavailable(whyOf(error)))),
      kept: (plugin, version) =>
        releaseIn(placeOf(plugin, version), plugin, version).pipe(
          Effect.orElseSucceed(() => null),
        ),
    });
  });

export interface ReleasesOptions {
  readonly packages: string;
  readonly fetch?: typeof globalThis.fetch;
  readonly build?: (
    folder: string,
  ) => Effect.Effect<string, ReleaseUnavailable>;
  readonly checkEvery?: Duration.Input;
  readonly now?: () => number;
}
