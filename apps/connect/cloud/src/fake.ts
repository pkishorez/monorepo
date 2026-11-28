import { Effect, Layer } from 'effect';
import type { Principal } from '@kestack/auth-toolkit';
import { fakeGuard, fakeSigning, signIn } from '@kestack/auth-toolkit/fake';
import { BotPlugin } from '@kestack/connect-plugin-bot/contract';
import { fakeAgent } from '@kestack/connect-plugin-bot/fake';
import { botServer } from '@kestack/connect-plugin-bot/server';
import { TodosPlugin } from '@kestack/connect-plugin-todos/contract';
import { TodosServer } from '@kestack/connect-plugin-todos/server';
import { FakeWorld } from '@kestack/kabuki/fake';
import { client as inProcess } from '@kestack/rpc-toolkit/rpc/in-process';
import { versionedClient } from '@kestack/rpc-toolkit/rpc/version-gap';
import { IDB } from '@kestack/std-toolkit/db/idb';
import {
  appHandlers,
  catalogLayer,
  connectionsOver,
  connectionsTable,
  heartbeatHandlers,
} from './server/index.ts';
import { AppApi } from './server/rpc/app/contract/index.ts';
import { HeartbeatApi, type Report } from '@kestack/connect/heartbeat';
import { Cloud } from './services/cloud/contract/index.ts';
import { computers, reachInTab } from './services/reach/fake/index.ts';

export const world = FakeWorld.make([signIn(), computers]);

const SERVERS = { todos: TodosServer, bot: botServer(fakeAgent) };

const fakeHash = (name: string) =>
  Array.from(new TextEncoder().encode(name), (byte) =>
    byte.toString(16).padStart(2, '0'),
  )
    .join('')
    .padEnd(64, '0')
    .slice(0, 64);

const catalog = Object.fromEntries(
  Object.keys(SERVERS).map((name) => [
    name,
    {
      hash: fakeHash(name),
      url: `https://connect.fake/releases/${name}/${fakeHash(name)}.mjs`,
      enabledByDefault: false,
    },
  ]),
);

const table = Layer.unwrap(
  Effect.sync(
    () =>
      IDB.make(connectionsTable, {
        database: IDB.database({ databaseName: 'connect:fake-cloud' }),
        mode: 'disposable',
      }).layer,
  ),
);

const middle = Layer.unwrap(
  Effect.gen(function* () {
    yield* Effect.logDebug('kestack-fake: Connect Cloud runs in this tab');
    const services = yield* Layer.build(
      Layer.mergeAll(
        catalogLayer({
          catalog,
          files: undefined,
          contracts: [TodosPlugin, BotPlugin],
        }),
        connectionsOver(table),
      ),
    );
    const given = Layer.succeedContext(services);
    const app = yield* Layer.build(
      inProcess(
        AppApi,
        Layer.mergeAll(
          appHandlers(null).pipe(Layer.provide(given)),
          fakeGuard.rpc(),
        ),
      ),
    );
    const cloud = yield* versionedClient(AppApi).pipe(
      Effect.provideContext(app),
    );
    const reporter = (signedIn: Principal) =>
      Effect.gen(function* () {
        const protocol = yield* Layer.build(
          inProcess(
            HeartbeatApi,
            Layer.mergeAll(
              heartbeatHandlers.pipe(Layer.provide(given)),
              fakeGuard.rpc({ as: signedIn }),
            ),
          ),
        );
        const beat = yield* versionedClient(HeartbeatApi).pipe(
          Effect.provideContext(protocol),
          Effect.provide(fakeSigning(signedIn)),
        );
        return (report: Report) => beat.Report(report).pipe(Effect.orDie);
      });
    return Layer.mergeAll(
      Layer.succeed(Cloud, cloud),
      reachInTab({ reporter, servers: SERVERS }),
    );
  }),
);

export const layer = middle.pipe(Layer.provideMerge(world.layer));
