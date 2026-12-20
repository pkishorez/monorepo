import { Cause, Deferred, Effect, Fiber, Layer, Ref, Stream } from 'effect';
import { HttpRouter } from 'effect/http';
import { RpcClient } from 'effect/rpc';
import type { Rpc } from 'effect/rpc';
import { client, route } from '@kestack/rpc-toolkit/rpc/websocket';
import { defaultBroadcaster } from '@kestack/std-toolkit/core';
import { ConnectServerForAppServer, SETUP_PATH } from '../connect/index.ts';
import type { Setup } from '../connect/index.ts';
import { APP_PATH } from '../app-contract/index.ts';
import { AppData } from './define.ts';
import type { AppServerDefinition, AppServerGiven } from './define.ts';

const REPORT_PATIENCE = '5 seconds';

class SetupMoved extends Error {
  constructor(first: Setup, next: Setup) {
    super(
      `Connect moved this app from port ${first.port} and ${first.dataFolder} to port ${next.port} and ${next.dataFolder}; it must be started again`,
    );
  }
}

const serve = <Rpcs extends Rpc.Any, Name extends string>(
  definition: AppServerDefinition<Rpcs, Name>,
  given: AppServerGiven,
  setup: Setup,
  key: Effect.Effect<string>,
) =>
  Effect.gen(function* () {
    const table = given.bindTable(definition.table, setup.dataFolder);
    yield* table.setup;
    yield* Layer.build(
      HttpRouter.serve(
        route(definition.contract, definition.handlers, {
          path: APP_PATH,
          key,
        }),
        { disableListenLog: true },
      ).pipe(
        Layer.provide([
          table.layer,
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
      const latest = yield* Ref.make<Setup | null>(null);
      const setups = Stream.runForEach(connect.Setup({ pass }), (setup) =>
        Effect.gen(function* () {
          const was = yield* Ref.getAndSet(latest, setup);
          if (
            was !== null &&
            (was.port !== setup.port || was.dataFolder !== setup.dataFolder)
          )
            return yield* Effect.die(new SetupMoved(was, setup));
          yield* Deferred.succeed(first, setup);
        }),
      );
      const following = yield* Effect.forkScoped(setups);
      const setup = yield* Deferred.await(first);
      yield* serve(
        definition,
        given,
        setup,
        Effect.map(Ref.get(latest), (now) => (now ?? setup).key),
      );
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
