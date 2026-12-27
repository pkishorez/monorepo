import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { Effect, Schema } from 'effect';
import { CONNECT } from '@kestack/connect-contracts/connect';
import { CannotPublish } from './errors.ts';

const CONNECT_SERVER = new URL('../../../connect/server/', import.meta.url);
const CONNECT_UI = new URL('../../../connect/ui/', import.meta.url);
const APPS = new URL('../../../apps/', import.meta.url);

const Package = Schema.fromJsonString(Schema.Struct({ name: Schema.String }));

const ConnectBuild = Schema.fromJsonString(
  Schema.Struct({ launcher: Schema.Int }),
);

const AppBuild = Schema.fromJsonString(
  Schema.Struct({
    id: Schema.String,
    name: Schema.String,
    icon: Schema.String,
    description: Schema.String,
    connect: Schema.Int,
  }),
);

const readBuiltFile = (folder: URL, file: string) =>
  Effect.gen(function* () {
    const at = new URL(`dist/${file}`, folder);
    if (existsSync(at)) return readFileSync(at, 'utf8');
    const { name } = Schema.decodeUnknownSync(Package)(
      readFileSync(new URL('package.json', folder), 'utf8'),
    );
    return yield* new CannotPublish({
      why: `${name} has no dist/${file}: run pnpm -F ${name} build`,
    });
  });

const readBuiltConnect = Effect.gen(function* () {
  const { launcher } = yield* Effect.orDie(
    Schema.decodeUnknownEffect(ConnectBuild)(
      yield* readBuiltFile(CONNECT_SERVER, 'connect.json'),
    ),
  );
  return {
    number: CONNECT,
    launcher,
    server: yield* readBuiltFile(CONNECT_SERVER, 'connect-server.mjs'),
    ui: yield* readBuiltFile(CONNECT_UI, 'connect-ui.mjs'),
  };
});

const readBuiltApp = (folder: URL) =>
  Effect.gen(function* () {
    const app = yield* Schema.decodeUnknownEffect(AppBuild)(
      yield* readBuiltFile(folder, 'app.json'),
    ).pipe(
      Effect.mapError(
        ({ message }) =>
          new CannotPublish({
            why: `${folder.pathname}dist/app.json cannot be read: ${message}`,
          }),
      ),
    );
    return {
      ...app,
      server: yield* readBuiltFile(folder, 'server.mjs'),
      ui: yield* readBuiltFile(folder, 'ui.mjs'),
    };
  });

export const readBuilt = Effect.gen(function* () {
  const connect = yield* readBuiltConnect;
  const apps = yield* Effect.forEach(
    readdirSync(APPS, { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map(({ name }) => new URL(`${name}/`, APPS))
      .filter((app) => existsSync(new URL('package.json', app))),
    readBuiltApp,
  );
  return { connect, apps } satisfies Built;
});

interface Files {
  readonly server: string;
  readonly ui: string;
}

export interface Built {
  readonly connect: Files & {
    readonly number: number;
    readonly launcher: number;
  };
  readonly apps: ReadonlyArray<Files & typeof AppBuild.Type>;
}
