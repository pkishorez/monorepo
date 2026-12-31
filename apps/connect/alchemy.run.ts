import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { Action, RemovalPolicy, Stack, Stage } from 'alchemy';
import type { RuntimeContext } from 'alchemy';
import * as Cloudflare from '@alchemy.run/cloudflare';
import { Config, Effect, Layer, Schedule } from 'effect';
import { connectTable } from '@kestack/connect-cloud-server';
import {
  publish,
  releaseBuilt,
  writeHistory,
  writeLatest,
} from '@kestack/connect-releases';
import { readBuilt } from '@kestack/connect-releases/built';
import type { Offer, WritableBucket } from '@kestack/connect-releases';
import { D1, providers } from '@kestack/std-toolkit/alchemy';
import { Migrations } from '@kestack/std-toolkit/migrations';
import { State, backend, where } from '@kestack/web-platform/app/alchemy';

const CONNECT = {
  host: 'connect',
  zone: 'kishore.app',
  testZone: 'kestack.dev',
} as const;

const PRODUCTION = `https://${CONNECT.host}.${CONNECT.zone}`;

const UI_DIR = fileURLToPath(new URL('./cloud/ui', import.meta.url));

export const Database = Cloudflare.D1.Database(
  'Database',
  Effect.map(Stage, (stage) => ({ name: `connect-db-${stage}` })),
);

export const Releases = Cloudflare.R2.Bucket(
  'Releases',
  Effect.map(Stage, (stage) => ({
    name: `connect-releases-${stage}`,
    forceDestroy: /^pr\d+$/.test(stage),
  })),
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

const releasesBucket = Effect.gen(function* () {
  const stage = yield* Stage;
  return yield* Cloudflare.R2.ReadWriteBucket(
    yield* Releases.pipe(RemovalPolicy.protect(stage === 'prod')),
  );
});

export const PublishRelease = Action(
  'PublishRelease',
  Effect.map(releasesBucket, (bucket) =>
    Effect.fn(function* ({ release }: { readonly release: string }) {
      yield* Effect.logInfo(`Publishing release ${release.slice(0, 8)}`);
      return yield* publish(yield* writable(bucket), yield* readBuilt);
    }),
  ).pipe(Effect.provide(Cloudflare.R2.ReadWriteBucketLocal)),
);

export const OfferRelease = Action(
  'OfferRelease',
  Effect.map(releasesBucket, (bucket) =>
    Effect.fn(function* ({
      release,
      commit,
      hasUncommitted,
    }: Omit<Offer, 'offeredAt'> & { readonly cloud: string }) {
      const into = yield* writable(bucket);
      yield* writeLatest(into, release);
      yield* writeHistory(into, { release, commit, hasUncommitted });
    }),
  ).pipe(Effect.provide(Cloudflare.R2.ReadWriteBucketLocal)),
);

const git = (...args: ReadonlyArray<string>) =>
  execFileSync('git', args, { cwd: import.meta.dirname, encoding: 'utf8' });

const builtFrom = Effect.sync(() => ({
  commit: git('rev-parse', 'HEAD').trim(),
  hasUncommitted: git('status', '--porcelain') !== '',
}));

const buildCloudUi = (env: {
  readonly STAGE: string;
  readonly VITE_AUTH_URL: string;
  readonly VITE_CLOUD_URL: string;
  readonly VITE_CLOUD_URL_FOR_APPS: string;
}) =>
  Effect.sync(() => {
    execFileSync('pnpm', ['build'], {
      cwd: UI_DIR,
      env: { ...process.env, ...env },
      stdio: 'inherit',
    });
  });

export const CloudWorker = Cloudflare.Worker(
  'Worker',
  Effect.gen(function* () {
    const at = yield* where(CONNECT);
    const isProd = at.stage === 'prod';
    const database = yield* Database.pipe(RemovalPolicy.protect(isProd));
    const releases = yield* Releases.pipe(RemovalPolicy.protect(isProd));
    const table = yield* D1.setup(
      'ConnectTable',
      Migrations.make(connectTable),
      {
        database,
        tableName: 'connect',
        mode: 'persistent',
      },
    );
    const authUrl = at.dev
      ? yield* Config.String('AUTH_URL')
      : isProd
        ? 'https://auth.kishore.app'
        : 'https://auth.kestack.dev';
    const domain = at.domain();
    if (!at.dev) {
      yield* buildCloudUi({
        STAGE: at.stage,
        VITE_AUTH_URL: authUrl,
        VITE_CLOUD_URL: '/',
        VITE_CLOUD_URL_FOR_APPS: at.url() ?? '/',
      });
    }
    return {
      main: './cloud/server/src/worker.ts',
      ...backend(at),
      workersDev: false,
      ...(domain === undefined ? {} : { domain }),
      ...(at.dev
        ? { dev: { port: yield* Config.Number('PORT') } }
        : {
            assets: {
              directory: './cloud/ui/dist',
              notFoundHandling: 'single-page-application' as const,
              runWorkerFirst: [
                '/rpc/*',
                '/releases/*',
                '/mcp',
                '/.well-known/*',
              ],
            },
          }),
      compatibility: { date: '2025-07-04', flags: ['nodejs_compat'] },
      env: {
        AUTH_URL: authUrl,
        DB: database,
        TABLE: table.tableName,
        RELEASES: releases,
        ...(at.dev || isProd ? {} : { PRODUCTION_URL: PRODUCTION }),
      },
    };
  }),
);

export default Stack(
  'ConnectCloud',
  {
    providers: Layer.provideMerge(providers(), Cloudflare.providers()),
    state: State,
  },
  Effect.gen(function* () {
    const built = yield* Effect.orDie(readBuilt);
    const release = yield* PublishRelease({
      release: (yield* releaseBuilt(built)).hash,
    });
    const worker = yield* CloudWorker;
    yield* OfferRelease({
      release,
      ...(yield* builtFrom),
      cloud: worker.workerName,
    });
    return worker;
  }),
);
