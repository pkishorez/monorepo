import { Action, localState, Stack, Stage } from 'alchemy';
import type { RuntimeContext } from 'alchemy';
import * as Cloudflare from '@alchemy.run/cloudflare';
import { Config, Effect, Layer, Schedule } from 'effect';
import { D1, providers } from '@kestack/std-toolkit/alchemy';
import { backend } from '@kestack/web-platform/app/alchemy';
import type { WritableBucket } from './src/services/releases/bucket/index.ts';
import { connectTable } from './src/db/index.ts';
import {
  publishLocally,
  readBuilt,
} from './src/services/releases/publish/index.ts';

export const Database = Cloudflare.D1.Database(
  'Database',
  Effect.map(Stage, (stage) => ({ name: `connect-db-${stage}` })),
);

export const Releases = Cloudflare.R2.Bucket(
  'Releases',
  Effect.map(Stage, (stage) => ({ name: `connect-releases-${stage}` })),
);

const throughRestarts = Effect.retry({
  schedule: Schedule.spaced('500 millis'),
  times: 10,
});

const writable = (client: Cloudflare.R2.ReadWriteBucketClient) =>
  Effect.map(Effect.context<RuntimeContext>(), (context): WritableBucket => {
    const run = Effect.runPromiseWith(context);
    return {
      get: (key) =>
        run(
          Effect.map(
            throughRestarts(client.get(key)),
            (object) => object && { text: () => run(object.text()) },
          ),
        ),
      put: (key, text, options) =>
        run(throughRestarts(client.put(key, text, options))),
    };
  });

export const PublishBuilt = Action(
  'PublishBuilt',
  Effect.gen(function* () {
    const bucket = yield* Cloudflare.R2.ReadWriteBucket(yield* Releases);
    return Effect.fn(function* ({
      built,
    }: {
      readonly built: ReadonlyArray<string>;
    }) {
      yield* Effect.logInfo(`Publishing ${built.join(', ')}`);
      yield* publishLocally(yield* writable(bucket), yield* readBuilt);
    });
  }).pipe(Effect.provide(Cloudflare.R2.ReadWriteBucketLocal)),
);

const builtNames = Effect.map(readBuilt, ({ connect: { release }, apps }) => [
  `Connect ${release.version} (${release.sha256.slice(0, 8)})`,
  ...apps.map(
    ({ id, release }) =>
      `${id} ${release.version} (${release.sha256['app.json'].slice(0, 8)})`,
  ),
]);

export const CloudWorker = Cloudflare.Worker(
  'Worker',
  Effect.gen(function* () {
    if ((yield* Stage) !== 'local')
      return yield* Effect.die(
        new Error('Connect runs only on this machine for now'),
      );
    const database = yield* Database;
    const releases = yield* Releases;
    yield* D1.table('ConnectTable', {
      table: connectTable,
      database,
      mode: 'persistent',
    });
    return {
      main: './src/worker.ts',
      ...backend({ dev: true }),
      workersDev: false,
      dev: { port: yield* Config.Number('PORT') },
      compatibility: { date: '2025-07-04', flags: ['nodejs_compat'] },
      env: {
        AUTH_URL: yield* Config.String('AUTH_URL'),
        DB: database,
        RELEASES: releases,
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
    yield* PublishBuilt({ built: yield* Effect.orDie(builtNames) });
    return yield* CloudWorker;
  }),
);
