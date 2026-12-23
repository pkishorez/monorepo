import { readFile } from 'node:fs/promises';
import { Action, localState, Stack, Stage } from 'alchemy';
import type { RuntimeContext } from 'alchemy';
import * as Cloudflare from '@alchemy.run/cloudflare';
import { Config, Effect, Layer } from 'effect';
import { D1, providers } from '@kestack/std-toolkit/alchemy';
import { backend } from '@kestack/web-platform/app/alchemy';
import { connectTable } from './src/db/index.ts';
import { publishApps, readBuiltApps } from './src/publish-apps/index.ts';
import type { AppsShelf } from './src/services/catalog/index.ts';
import { readReleaseList } from './src/services/releases/index.ts';

const APP_PACKAGES = new URL('../../apps/', import.meta.url);

const releaseList = Effect.flatMap(
  Effect.promise(() => readFile('./dist/releases.json', 'utf8')),
  readReleaseList,
);

export const Database = Cloudflare.D1.Database(
  'Database',
  Effect.map(Stage, (stage) => ({ name: `connect-users-${stage}` })),
);

export const Apps = Cloudflare.R2.Bucket(
  'Apps',
  Effect.map(Stage, (stage) => ({ name: `connect-apps-${stage}` })),
);

const r2Shelf = (client: Cloudflare.R2.ReadWriteBucketClient) =>
  Effect.map(Effect.context<RuntimeContext>(), (context): AppsShelf => {
    const run = Effect.runPromiseWith(context);
    return {
      list: (options) => run(client.list(options)),
      get: (key) =>
        run(
          Effect.map(
            client.get(key),
            (object) => object && { text: () => run(object.text()) },
          ),
        ),
      put: (key, text, options) => run(client.put(key, text, options)),
    };
  });

export const PublishApps = Action(
  'PublishApps',
  Effect.gen(function* () {
    const bucket = yield* Cloudflare.R2.ReadWriteBucket(yield* Apps);
    return Effect.fn(function* ({
      built,
    }: {
      readonly built: ReadonlyArray<string>;
    }) {
      yield* Effect.logInfo(`Publishing ${built.join(', ')}`);
      const { connect } = yield* releaseList;
      yield* publishApps(
        yield* r2Shelf(bucket),
        yield* readBuiltApps(APP_PACKAGES),
        connect[0],
      );
    });
  }).pipe(Effect.provide(Cloudflare.R2.ReadWriteBucketLocal)),
);

const builtVersions = Effect.map(readBuiltApps(APP_PACKAGES), (built) =>
  built.map(({ manifest }) => `${manifest.id} ${manifest.version}`),
);

export const CloudWorker = Cloudflare.Worker(
  'Worker',
  Effect.gen(function* () {
    if ((yield* Stage) !== 'local')
      return yield* Effect.die(
        new Error('Connect runs only on this machine for now'),
      );
    const database = yield* Database;
    const apps = yield* Apps;
    yield* D1.table('ConnectTable', {
      table: connectTable,
      database,
      mode: 'persistent',
    });
    return {
      main: './src/worker.ts',
      ...backend({ dev: true }),
      assets: './dist/site',
      workersDev: false,
      dev: { port: yield* Config.Number('PORT') },
      compatibility: { date: '2025-07-04', flags: ['nodejs_compat'] },
      env: {
        APPS: apps,
        AUTH_URL: yield* Config.String('AUTH_URL'),
        DB: database,
        RELEASES: yield* Effect.promise(() =>
          readFile('./dist/releases.json', 'utf8'),
        ),
      },
    };
  }),
);

export default Stack(
  'ConnectCloud',
  {
    providers: Layer.provideMerge(providers(), Cloudflare.providers()),
    state: localState(),
  },
  Effect.gen(function* () {
    yield* PublishApps({ built: yield* Effect.orDie(builtVersions) });
    return yield* CloudWorker;
  }),
);
