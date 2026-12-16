import { existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { Console, Effect, Option, Schema } from 'effect';
import { isLocalName } from '@kestack/connect-plugin-contract/shared';
import {
  PACKAGE_FILE,
  PluginPackageJson,
} from '@kestack/connect-plugin-contract/package';
import {
  CLI_RELEASE_FILE,
  CliReleaseJson,
  newestLogged,
  type Release,
  releaseAssetOf,
  ReleaseListJson,
  releaseTagOf,
  releaseVersion,
  runtimeAssetOf,
  runtimeTagOf,
  RUNTIME_NAME,
  unloggedLine,
} from '@kestack/connect-cloud-contract/releases';
import { packFolder } from '../../services/releases/real/index.js';
import type { Wiring } from '../shared.js';
import { builtOf, logOf } from './release.js';
import { buildRuntime } from './runtime.js';

const LIST_FILE = 'releases.json';

const NOT_RELEASED = 'Built from this branch; not released yet.';

const GITHUB = /^[^/\s]+\/[^/\s]+$/;

const sizeOf = (bytes: number) => `${(bytes / 1024).toFixed(1)} kB`;

const decodePackage = Schema.decodeUnknownEffect(PluginPackageJson);

const encodeList = Schema.encodeEffect(ReleaseListJson);

const encodeCli = Schema.encodeEffect(CliReleaseJson);

const runtimeFrom = (
  root: string,
  urlOf: (asset: string, tag: string) => string,
) =>
  Effect.gen(function* () {
    const { version, bytes, sha256 } = yield* buildRuntime(resolve(root));
    const asset = runtimeAssetOf(sha256);
    const json = yield* encodeCli({
      version,
      url: urlOf(asset, runtimeTagOf(sha256)),
      sha256,
    }).pipe(
      Effect.mapError(
        (cause) => new Error('The Runtime cannot be listed', { cause }),
      ),
    );
    return { asset, bytes, json, sha256 };
  });

const pretty = (json: string) =>
  `${JSON.stringify(JSON.parse(json), null, 2)}\n`;

const pluginsIn = (folder: string) =>
  Effect.try({
    try: () =>
      readdirSync(folder, { withFileTypes: true })
        .filter(
          (entry) =>
            entry.isDirectory() &&
            !isLocalName(entry.name) &&
            existsSync(join(folder, entry.name, 'package.json')),
        )
        .map((entry) => join(folder, entry.name))
        .sort(),
    catch: (cause) => new Error(`Could not read ${folder}`, { cause }),
  });

const urlsOf = (flags: ReleasesFlags) => {
  const base = Option.getOrNull(flags.baseUrl);
  const github = Option.getOrNull(flags.github);
  if ((base === null) === (github === null))
    return Effect.fail(
      new Error('Give one of --base-url <url> and --github <owner>/<repo>'),
    );
  if (base !== null)
    return Effect.succeed(
      (asset: string, _tag: string) => `${base.replace(/\/+$/, '')}/${asset}`,
    );
  if (github === null || !GITHUB.test(github))
    return Effect.fail(new Error(`${github} is not <owner>/<repo>`));
  return Effect.succeed(
    (asset: string, tag: string) =>
      `https://github.com/${github}/releases/download/${encodeURIComponent(tag)}/${asset}`,
  );
};

const packageOf = (out: string, files: ReadonlyMap<string, Uint8Array>) =>
  decodePackage(
    new TextDecoder().decode(files.get(PACKAGE_FILE) ?? new Uint8Array()),
  ).pipe(
    Effect.mapError(
      (cause) =>
        new Error(`${join(out, PACKAGE_FILE)} cannot be read`, { cause }),
    ),
  );

const releasedFrom = (
  root: string,
  urlOf: (asset: string, tag: string) => string,
) =>
  Effect.gen(function* () {
    const { built, files, hash } = yield* builtOf(root);
    const pkg = yield* packageOf(built.out, files);
    const log = yield* logOf(root);
    const newest = newestLogged(log);
    const asset = releaseAssetOf(pkg.name, hash);
    const bytes = yield* packFolder(built.out).pipe(
      Effect.mapError(
        (error) => new Error(`Could not pack ${error.path}: ${error.message}`),
      ),
    );
    const release: Release = {
      name: pkg.name,
      title: pkg.title ?? pkg.name,
      about: pkg.about,
      note:
        newest !== null && newest.hash === hash ? newest.note : NOT_RELEASED,
      builtAt: Date.now(),
      from: {
        _tag: 'Archive',
        hash,
        url: urlOf(asset, releaseTagOf(pkg.name, hash)),
      },
      ...(pkg.permissions === undefined
        ? {}
        : { permissions: pkg.permissions }),
      ...(pkg.contracts?.['actions'] === undefined
        ? {}
        : { actions: pkg.contracts['actions'] }),
    };
    return {
      release,
      hash,
      asset,
      bytes,
      unlogged: unloggedLine(pkg.name, hash, log),
    };
  });

export const releases =
  (wiring: Wiring) => (folder: string, flags: ReleasesFlags) =>
    Effect.gen(function* () {
      const urlOf = yield* urlsOf(flags);
      const out = resolve(flags.out);
      const roots = yield* pluginsIn(resolve(folder));
      const made = yield* Effect.forEach(roots, (root) =>
        releasedFrom(root, urlOf),
      );
      const runtime = Option.isSome(flags.cli)
        ? yield* runtimeFrom(flags.cli.value, urlOf)
        : null;
      const unlogged = made.flatMap((each) =>
        each.unlogged === null ? [] : [each.unlogged],
      );
      if (flags.requireLogged && unlogged.length > 0)
        return yield* Effect.fail(new Error(unlogged.join('\n')));
      const list = yield* encodeList(
        made
          .map((each) => each.release)
          .sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0)),
      ).pipe(
        Effect.mapError(
          (cause) => new Error('The releases cannot be listed', { cause }),
        ),
      );
      yield* Effect.try({
        try: () => {
          mkdirSync(out, { recursive: true });
          for (const each of made)
            writeFileSync(join(out, each.asset), each.bytes);
          writeFileSync(join(out, LIST_FILE), pretty(list));
          if (runtime !== null) {
            writeFileSync(join(out, runtime.asset), runtime.bytes);
            writeFileSync(join(out, CLI_RELEASE_FILE), pretty(runtime.json));
          }
        },
        catch: (cause) => new Error(`Could not write ${out}`, { cause }),
      });
      yield* Console.log(
        [
          ...made.map(
            ({ release, hash, bytes }) =>
              `${release.name}  ${releaseVersion(hash)}  ${sizeOf(bytes.length)}`,
          ),
          ...(runtime === null
            ? []
            : [
                `${RUNTIME_NAME}  ${releaseVersion(runtime.sha256)}  ${sizeOf(runtime.bytes.length)}`,
              ]),
        ].join('\n'),
      );
    }).pipe(Effect.provide(wiring.build));

export interface ReleasesFlags {
  readonly out: string;
  readonly baseUrl: Option.Option<string>;
  readonly github: Option.Option<string>;
  readonly requireLogged: boolean;
  readonly cli: Option.Option<string>;
}
