import { Cause, Deferred, Effect, Fiber, Layer, Stream } from 'effect';
import { HttpRouter } from 'effect/http';
import { RpcClient } from 'effect/rpc';
import type { Rpc } from 'effect/rpc';
import { client, route } from '@kestack/rpc-toolkit/rpc/websocket';
import { defaultBroadcaster } from '@kestack/std-toolkit/core';
import { ConnectServerForAppServer, SETUP_PATH } from '../connect/index.ts';
import type { Setup } from '../connect/index.ts';
import { APP_PATH } from '../app-contract/index.ts';
import { AppData } from './define.ts';
import { filesRoute } from './files.ts';
import type { AppServerDefinition, AppServerGiven } from './define.ts';

const REPORT_PATIENCE = '5 seconds';

export const serveApp = <Rpcs extends Rpc.Any, Name extends string>(
  definition: AppServerDefinition<Rpcs, Name>,
  given: Omit<AppServerGiven, 'connect'>,
  setup: Setup,
) =>
  Effect.gen(function* () {
    const table = given.bindTable(definition.table, setup.dataFolder);
    yield* table.setup;
    yield* Layer.build(
      HttpRouter.serve(
        Layer.merge(
          route(definition.contract, definition.handlers, {
            path: APP_PATH,
            key: setup.key,
          }),
          definition.files === undefined
            ? Layer.empty
            : filesRoute(definition.files, setup.key),
        ),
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

export const runAppServer = <Rpcs extends Rpc.Any, Name extends string>(
  definition: AppServerDefinition<Rpcs, Name>,
  given: AppServerGiven,
) =>
  Effect.gen(function* () {
    const { pass } = given.connect;
    const connect = yield* RpcClient.make(ConnectServerForAppServer);
    const program = Effect.gen(function* () {
      const first = yield* Deferred.make<Setup>();
      const following = yield* Effect.forkScoped(
        Stream.runForEach(connect.Setup({ pass }), (setup) =>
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
        connect
          .Report({ pass, why: Cause.pretty(cause) })
          .pipe(Effect.timeout(REPORT_PATIENCE), Effect.ignore),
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
