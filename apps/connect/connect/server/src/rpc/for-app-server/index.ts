import { Effect, Stream } from 'effect';
import {
  ConnectServerForAppServerAnswers,
  PATH,
  Refused,
  PROVIDED,
} from '@kestack/connect-contracts/connect-server/for-app-server';
import type { LiveInstance } from '@kestack/kabuki/types';
import { server as serve } from '@kestack/rpc-toolkit/rpc/websocket/long-running';
import { about } from '../../about.ts';
import type { Server } from '../../actor-server/index.ts';
import { AppKeys } from '../../services/app-keys/contract/index.ts';

const NOT_A_PASS = 'This pass starts no App on this Computer';

const NOT_RUNNING = 'The App is not running';

const refused = (error: { readonly _tag: string; readonly why?: string }) =>
  new Refused({
    why: error._tag === 'Refused' ? (error.why ?? NOT_RUNNING) : NOT_RUNNING,
  });

export const handlersForAppServer = (server: LiveInstance<typeof Server>) =>
  serve(
    ConnectServerForAppServerAnswers,
    ConnectServerForAppServerAnswers.toLayer(
      Effect.gen(function* () {
        const keys = yield* AppKeys;
        const findApp = (pass: string) => {
          const start = keys.claimedStart(pass);
          const app =
            start === null
              ? undefined
              : server.children.apps?.child('apps', start.id);
          return app === undefined
            ? Effect.fail(new Refused({ why: NOT_A_PASS }))
            : Effect.succeed(app);
        };
        return {
          About: () => Effect.succeed({ ...about, ...PROVIDED }),
          'Setup.Watch': ({ pass }) =>
            Stream.unwrap(
              Effect.gen(function* () {
                const app = yield* findApp(pass);
                const setups = yield* app.operations
                  .setup({ pass })
                  .pipe(Effect.timeout('1 minute'), Effect.mapError(refused));
                return Stream.fromQueue(setups).pipe(Stream.mapError(refused));
              }),
            ),
          'Crash.Report': ({ pass, why }) =>
            Effect.flatMap(findApp(pass), (app) =>
              app.operations
                .report({ pass, why })
                .pipe(Effect.timeout('10 seconds'), Effect.mapError(refused)),
            ),
        };
      }),
    ),
    { path: PATH },
  );
