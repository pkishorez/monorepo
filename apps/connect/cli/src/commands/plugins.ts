import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { Console, Effect, Schema } from 'effect';
import { PACKAGE_FILE, PluginPackageJson } from '@kestack/connect-plugin';
import { UPLOAD_LIMIT } from '../server/rpc/upload/contract/index.js';
import { Cloud } from '../services/cloud/contract/index.js';
import { SignIn } from '../services/sign-in/contract/index.js';
import { readConnection } from '../services/store/real/index.js';
import type { AccountFlags } from './cli.js';
import { foldersOf, type Wiring } from './shared.js';

const BUILT = join('dist', 'package');

const packageFolder = (folder: string) => {
  const given = resolve(folder);
  if (existsSync(join(given, PACKAGE_FILE))) return given;
  const built = join(given, BUILT);
  if (existsSync(join(built, PACKAGE_FILE))) return built;
  return null;
};

export const filesOf = (folder: string) =>
  Effect.gen(function* () {
    const found = packageFolder(folder);
    if (found === null)
      return yield* Effect.fail(
        new Error(
          `${folder} has no ${PACKAGE_FILE}: build it first with \`connect-plugin build\``,
        ),
      );
    const manifest = readFileSync(join(found, PACKAGE_FILE));
    const pkg = yield* Schema.decodeUnknownEffect(PluginPackageJson)(
      manifest.toString('utf8'),
    ).pipe(
      Effect.mapError(
        () => new Error(`${join(found, PACKAGE_FILE)} is not a Plugin's`),
      ),
    );
    const files: Record<string, Uint8Array> = {
      [PACKAGE_FILE]: new Uint8Array(manifest),
    };
    for (const file of Object.keys(pkg.files)) {
      const path = join(found, file);
      if (!existsSync(path))
        return yield* Effect.fail(
          new Error(`${PACKAGE_FILE} lists ${file}, but ${path} is missing`),
        );
      files[file] = new Uint8Array(readFileSync(path));
    }
    const size = Object.values(files).reduce(
      (total, file) => total + file.byteLength,
      0,
    );
    if (size > UPLOAD_LIMIT)
      return yield* Effect.fail(
        new Error(
          `${pkg.name} is ${megabytes(size)}, and a Version may be at most ${megabytes(UPLOAD_LIMIT)}`,
        ),
      );
    return { name: pkg.name, files };
  });

const megabytes = (bytes: number) => `${(bytes / 1024 / 1024).toFixed(1)} MB`;

const signedIn = Effect.gen(function* () {
  const signIn = yield* SignIn;
  const saved = yield* signIn.saved;
  if (saved === null) yield* signIn.signIn;
});

const withAccount =
  (wiring: Wiring) =>
  <A, E>(flags: AccountFlags, program: Effect.Effect<A, E, Cloud>) =>
    Effect.gen(function* () {
      const own = yield* foldersOf(flags.name);
      const kept = yield* readConnection(own.db).pipe(
        Effect.orElseSucceed(() => null),
      );
      const cloud = kept?.cloud ?? flags.cloud;
      yield* Effect.sync(() => mkdirSync(own.home, { recursive: true }));
      return yield* Effect.andThen(signedIn, program).pipe(
        Effect.provide(wiring.account(own, cloud)),
        Effect.scoped,
      );
    });

export const upload =
  (wiring: Wiring) => (folder: string, force: boolean, flags: AccountFlags) =>
    Effect.gen(function* () {
      const { name, files } = yield* filesOf(folder);
      yield* Console.log(`Uploading ${name}`);
      const uploaded = yield* withAccount(wiring)(
        flags,
        Effect.flatMap(Cloud, (cloud) => cloud.upload({ files, force })).pipe(
          Effect.catchTag('UploadRefused', ({ why }) =>
            Effect.fail(
              new Error(
                `Cloud refused ${name}: ${why}\nUpload it with --force to start its tables afresh on every Computer: each sets its database aside, deleting nothing, and keeps its Assets`,
              ),
            ),
          ),
        ),
      );
      yield* Console.log(
        [
          `Uploaded ${uploaded.name} as ${uploaded.id}`,
          `Version ${uploaded.hash}`,
          ...(uploaded.fresh
            ? [
                'Its tables start afresh: each Computer sets its database aside before running it',
              ]
            : []),
        ].join('\n'),
      );
    });

export const yours = (wiring: Wiring) => (flags: AccountFlags) =>
  Effect.gen(function* () {
    const listed = yield* withAccount(wiring)(
      flags,
      Effect.flatMap(Cloud, (cloud) => cloud.yours),
    );
    if (listed.length === 0)
      return yield* Console.log(
        'You have no Plugins of your own yet; add one with `ke-connect upload <folder>`',
      );
    for (const plugin of listed)
      yield* Console.log(
        `${plugin.id}  ${plugin.title}  ${plugin.hash.slice(0, 12)}${plugin.fresh ? '  fresh' : ''}  ${new Date(plugin.uploadedAt).toISOString()}\n  ${plugin.about}`,
      );
  });

export const deletePlugin =
  (wiring: Wiring) => (plugin: string, flags: AccountFlags) =>
    withAccount(wiring)(
      flags,
      Effect.flatMap(Cloud, (cloud) => cloud.delete(plugin)).pipe(
        Effect.catchTag('NotYours', () =>
          Effect.fail(new Error(`${plugin} is not one of your Plugins`)),
        ),
      ),
    ).pipe(
      Effect.andThen(
        Console.log(
          `Deleted ${plugin}: it stops on every Computer, and its data stays on each`,
        ),
      ),
    );
