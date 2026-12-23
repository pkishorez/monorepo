import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { Effect, Schema } from 'effect';
import { AppManifest } from '@kestack/connect-contracts/cloud-server/for-connect-server';
import type {
  AppRelease,
  ConnectRelease,
  ReleasedApp,
} from '../bucket/index.ts';
import { CannotPublish } from './errors.ts';

const CONNECT_PACKAGE = new URL(
  '../../../../../../connect/server/',
  import.meta.url,
);
const APP_PACKAGES = new URL('../../../../../../apps/', import.meta.url);
const APP_PACKAGE = '@kestack/connect-app-';

const Package = Schema.Struct({ name: Schema.String, version: Schema.String });

const ConnectBuild = Schema.Struct({
  version: Schema.String,
  needsLauncher: Schema.String,
  provides: Schema.Record(Schema.String, Schema.String),
  sha256: Schema.String,
});

const sha256 = (text: string) =>
  createHash('sha256').update(text).digest('hex');

const read = (path: string, folder: URL) =>
  readFileSync(new URL(path, folder), 'utf8');

const readBuiltConnect = Effect.gen(function* () {
  const dist = new URL('dist/', CONNECT_PACKAGE);
  if (!existsSync(new URL('release.json', dist)))
    return yield* new CannotPublish({
      why: 'Connect is not built: run pnpm -F @kestack/connect-server build',
    });
  const release = yield* Effect.orDie(
    Schema.decodeUnknownEffect(Schema.fromJsonString(ConnectBuild))(
      read('release.json', dist),
    ),
  );
  return { release, file: read('connect-server.mjs', dist) };
});

const readBuiltApp = (folder: URL) =>
  Effect.gen(function* () {
    const { name, version } = yield* Effect.orDie(
      Schema.decodeUnknownEffect(Schema.fromJsonString(Package))(
        read('package.json', folder),
      ),
    );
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
    const text = read('app.json', dist);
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
    const server = read('server.mjs', dist);
    const ui = read('ui.mjs', dist);
    if (
      sha256(server) !== manifest.sha256['server.mjs'] ||
      sha256(ui) !== manifest.sha256['ui.mjs']
    )
      return yield* notBuilt('has files its app.json does not describe');
    return [builtApp(manifest, { server, ui, manifest: text })];
  });

export const builtApp = (
  { id, name, icon, description, version, needs }: Omit<AppManifest, 'sha256'>,
  files: {
    readonly server: string;
    readonly ui: string;
    readonly manifest: string;
  },
): BuiltApp => ({
  id,
  name,
  icon,
  description,
  release: {
    version,
    needs,
    sha256: {
      'app.json': sha256(files.manifest),
      'server.mjs': sha256(files.server),
      'ui.mjs': sha256(files.ui),
    },
  },
  files: {
    'app.json': files.manifest,
    'server.mjs': files.server,
    'ui.mjs': files.ui,
  },
});

export const readBuilt = Effect.gen(function* () {
  const connect = yield* readBuiltConnect;
  const apps = yield* Effect.forEach(
    readdirSync(APP_PACKAGES, { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map(({ name }) => new URL(`${name}/`, APP_PACKAGES))
      .filter((app) => existsSync(new URL('package.json', app))),
    readBuiltApp,
  );
  return { connect, apps: apps.flat() } satisfies Built;
});

export interface BuiltConnect {
  readonly release: ConnectRelease;
  readonly file: string;
}

export interface BuiltApp extends Omit<ReleasedApp, 'versions'> {
  readonly release: AppRelease;
  readonly files: { readonly [name in keyof AppRelease['sha256']]: string };
}

export interface Built {
  readonly connect: BuiltConnect;
  readonly apps: ReadonlyArray<BuiltApp>;
}
