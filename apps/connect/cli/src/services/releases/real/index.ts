import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { Duration, Effect, Layer, Schema } from 'effect';
import {
  contentHash,
  loadPackage,
  localVersion,
  PACKAGE_FILE,
  type PluginPackage,
  PluginPackageJson,
  TABLES_FILE,
} from '@kestack/connect-plugin-contract/package';
import { type PluginSource } from '@kestack/connect-plugin-contract/shared';
import { releaseVersion } from '@kestack/connect-cloud-contract/releases';
import {
  type Release,
  Releases,
  ReleaseUnavailable,
} from '../contract/index.js';
import { attempt, keepOnce, readIfThere } from './disk.js';
import { cliBuild, folderOf, hashOf } from './folder.js';
import { gitHub } from './github.js';
import { pack, unpack } from './tar.js';

export { cliBuild };

const CHECK_EVERY = Duration.minutes(10);

const unavailable = (why: string) => new ReleaseUnavailable({ why });

export const readAll = (folder: string) =>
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
      ...(pkg.permissions?.keys === undefined
        ? {}
        : { keys: pkg.permissions.keys }),
      ...(pkg.contracts?.['actions'] === undefined
        ? {}
        : { actions: pkg.contracts['actions'] }),
    } satisfies Release;
  });

const messageOf = (cause: unknown) =>
  cause instanceof Error ? cause.message : String(cause);

const whyOf = (error: { readonly _tag: string; readonly message: string }) =>
  error._tag === 'ReleaseUnavailable'
    ? (error as ReleaseUnavailable).why
    : error.message;

export const layer = (options: ReleasesOptions) =>
  Layer.sync(Releases, () => {
    const fetch = options.fetch ?? globalThis.fetch;
    const github = gitHub({
      fetch,
      checkEvery: Duration.toMillis(
        Duration.fromInputUnsafe(options.checkEvery ?? CHECK_EVERY),
      ),
      now: options.now ?? Date.now,
    });
    const build = options.build ?? cliBuild;
    const placeOf = (plugin: string, version: string) =>
      join(options.packages, plugin, version);

    const checked = (files: ReadonlyMap<string, Uint8Array>) =>
      Effect.map(
        loadPackage((file) => Effect.succeed(files.get(file) ?? null)),
        (loaded) => loaded.package,
      );

    const kept = (folder: string, files: ReadonlyMap<string, Uint8Array>) =>
      Effect.tap(checked(files), () => keepOnce(folder, files));

    const unpacked = (what: string, bytes: Uint8Array) =>
      Effect.try({
        try: () => unpack(bytes),
        catch: (cause) =>
          unavailable(`${what} is not a Package: ${messageOf(cause)}`),
      });

    const cloudUrl = (url: string) =>
      !url.startsWith('/')
        ? Effect.succeed(url)
        : options.cloud === undefined
          ? Effect.fail(
              unavailable(`${url} is kept by a Cloud, and none was named`),
            )
          : Effect.succeed(`${options.cloud.replace(/\/+$/, '')}${url}`);

    const download = (url: string) =>
      Effect.tryPromise({
        try: async () => {
          const response = await fetch(url, {
            headers: {
              accept: 'application/octet-stream',
              'user-agent': 'ke-connect',
            },
          });
          if (!response.ok) throw new Error(`it answered ${response.status}`);
          return new Uint8Array(await response.arrayBuffer());
        },
        catch: (cause) =>
          unavailable(`Could not download ${url}: ${messageOf(cause)}`),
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
          const files = yield* unpacked(`${plugin} ${picked.version}`, bytes);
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

    const fromRelease = (
      plugin: string,
      source: Extract<PluginSource, { readonly _tag: 'Release' }>,
    ) =>
      Effect.gen(function* () {
        const version = releaseVersion(source.hash);
        const folder = placeOf(plugin, version);
        if (!existsSync(join(folder, PACKAGE_FILE))) {
          const url = yield* cloudUrl(source.url);
          yield* Effect.log(`Downloading ${plugin} ${version} from ${url}`);
          const files = yield* unpacked(
            `${plugin} ${version}`,
            yield* download(url),
          );
          const hash = yield* contentHash(files);
          if (hash !== source.hash)
            return yield* unavailable(
              `${url} holds ${hash}, not the ${source.hash} this Cloud lists for ${plugin}`,
            );
          yield* named(plugin, yield* checked(files));
          yield* keepOnce(folder, files);
        }
        return yield* keptRelease(plugin, version);
      });

    const newestFrom = (plugin: string, source: PluginSource) => {
      switch (source._tag) {
        case 'GitHub':
          return fromGitHub(plugin, source);
        case 'Folder':
          return fromFolder(plugin, source.path);
        case 'Release':
          return fromRelease(plugin, source);
        case 'Official':
          return Effect.fail(
            unavailable(`this Cloud has no release of ${source.plugin} yet`),
          );
      }
    };

    return Releases.of({
      newest: (plugin, source) =>
        newestFrom(plugin, source).pipe(
          Effect.mapError((error) => unavailable(whyOf(error))),
        ),
      kept: (plugin, version) =>
        releaseIn(placeOf(plugin, version), plugin, version).pipe(
          Effect.orElseSucceed(() => null),
        ),
    });
  });

export interface ReleasesOptions {
  readonly packages: string;
  readonly cloud?: string;
  readonly fetch?: typeof globalThis.fetch;
  readonly build?: (
    folder: string,
  ) => Effect.Effect<string, ReleaseUnavailable>;
  readonly checkEvery?: Duration.Input;
  readonly now?: () => number;
}
