import { Cause, Deferred, Effect, Fiber, Layer, Stream } from 'effect';
import { HttpRouter } from 'effect/http';
import { RpcClient } from 'effect/rpc';
import { client } from '@kestack/rpc-toolkit/rpc/websocket';
import { server } from '@kestack/rpc-toolkit/rpc/websocket/long-running';
import { defaultBroadcaster } from '@kestack/std-toolkit/core';
import { Migrations } from '@kestack/std-toolkit/migrations';
import {
  CONNECT,
  ConnectServerForAppServer,
  mcpRoute,
  SETUP_PATH,
} from '../connect/index.ts';
import type { Setup } from '../connect/index.ts';
import { APP_PATH, TOOLS_PATH } from '../app-contract/index.ts';
import type { AppParts } from '../app-contract/index.ts';
import { callsLayer } from './calls.ts';
import { AppData } from './define.ts';
import { filesRoute } from './files.ts';
import { toolsLayer } from './tools.ts';
import type { AppServerDefinition, AppServerGiven } from './define.ts';

const REPORT_PATIENCE = '5 seconds';

export const serveApp = <Parts extends AppParts, Name extends string>(
  definition: AppServerDefinition<Parts, Name>,
  given: Omit<AppServerGiven, 'connect'>,
  setup: Setup,
) =>
  Effect.gen(function* () {
    const { contract, handlers, files } = definition;
    const table = given.bindTable(
      definition.table,
      setup.dataFolder,
      definition.migrations ?? Migrations.make<string>(definition.table),
    );
    yield* table.setup;
    yield* Layer.build(
      HttpRouter.serve(
        Layer.mergeAll(
          server(contract.calls, callsLayer(contract), {
            path: APP_PATH,
            key: setup.key,
          }),
          mcpRoute(toolsLayer(contract, given.cardPage), {
            name: 'app',
            version: `${CONNECT}`,
            path: TOOLS_PATH,
            key: setup.key,
          }),
          files === undefined ? Layer.empty : filesRoute(files, setup.key),
        ).pipe(Layer.provide(handlers)),
        { disableListenLog: true },
      ).pipe(
        Layer.provide([
          table.layer,
          given.disk,
          defaultBroadcaster,
          Layer.succeed(AppData)({ folder: setup.dataFolder }),
        ]),
        Layer.provide(given.listen(setup.port)),
      ),
    );
  });

export const runAppServer = <Parts extends AppParts, Name extends string>(
  definition: AppServerDefinition<Parts, Name>,
  given: AppServerGiven,
) =>
  Effect.gen(function* () {
    const { pass } = given.connect;
    const connect = yield* RpcClient.make(ConnectServerForAppServer);
    const program = Effect.gen(function* () {
      const first = yield* Deferred.make<Setup>();
      const following = yield* Effect.forkScoped(
        Stream.runForEach(connect['Setup.Watch']({ pass }), (setup) =>
          Deferred.succeed(first, setup),
        ),
      );
      const setup = yield* Effect.raceFirst(
        Deferred.await(first),
        Effect.andThen(Fiber.join(following), Effect.never),
      );
      yield* serveApp(definition, given, setup);
      return yield* Fiber.join(following);
    });
    return yield* program.pipe(
      Effect.tapCause((cause) =>
        connect['Crash.Report']({ pass, why: Cause.pretty(cause) }).pipe(
          Effect.timeout(REPORT_PATIENCE),
          Effect.ignore,
        ),
      ),
    );
  }).pipe(
    Effect.provide(
      client(ConnectServerForAppServer, {
        url: `${given.connect.url}${SETUP_PATH}`,
        retryTransientErrors: false,
      }),
    ),
  );
