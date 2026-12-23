import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { Effect, Schema } from 'effect';
import { AppManifest } from '@kestack/connect-contracts/cloud-server/for-connect-server';
import type { AppFileName } from '../services/catalog/index.ts';
import { CannotPublish } from './errors.ts';

const APP_PACKAGE = '@kestack/connect-app-';

const Package = Schema.Struct({ name: Schema.String, version: Schema.String });

const FILES = ['server.mjs', 'ui.mjs'] as const;

const sha256 = (text: string) =>
  createHash('sha256').update(text).digest('hex');

const readBuiltApp = (folder: URL) =>
  Effect.gen(function* () {
    const { name, version } = yield* Schema.decodeUnknownEffect(
      Schema.fromJsonString(Package),
    )(readFileSync(new URL('package.json', folder), 'utf8')).pipe(Effect.orDie);
    if (!name.startsWith(APP_PACKAGE)) return [];
    const dist = new URL('dist/', folder);
    const notBuilt = (why: string) =>
      Effect.fail(
        new CannotPublish({
          why: `${name} ${version} ${why}: run pnpm -F ${name} build`,
        }),
      );
    if (!existsSync(new URL('app.json', dist)))
      return yield* notBuilt('is not built');
    const text = readFileSync(new URL('app.json', dist), 'utf8');
    const manifest = yield* Schema.decodeUnknownEffect(
      Schema.fromJsonString(AppManifest),
    )(text).pipe(
      Effect.mapError(
        (error) =>
          new CannotPublish({
            why: `${name} ${version} has an app.json Connect cannot read: ${error.message}`,
          }),
      ),
    );
    if (manifest.version !== version)
      return yield* notBuilt(`was built as ${manifest.version}`);
    const [server, ui] = FILES.map((file) =>
      readFileSync(new URL(file, dist), 'utf8'),
    ) as [string, string];
    if (
      sha256(server) !== manifest.sha256['server.mjs'] ||
      sha256(ui) !== manifest.sha256['ui.mjs']
    )
      return yield* notBuilt('has files its app.json does not describe');
    return [
      {
        manifest,
        files: { 'app.json': text, 'server.mjs': server, 'ui.mjs': ui },
      },
    ];
  });

export const readBuiltApps = (folder: URL) =>
  Effect.map(
    Effect.forEach(
      readdirSync(folder, { withFileTypes: true })
        .filter((entry) => entry.isDirectory())
        .map(({ name }) => new URL(`${name}/`, folder))
        .filter((app) => existsSync(new URL('package.json', app))),
      readBuiltApp,
    ),
    (apps): ReadonlyArray<BuiltApp> => apps.flat(),
  );

export interface BuiltApp {
  readonly manifest: AppManifest;
  readonly files: { readonly [name in AppFileName]: string };
}
