import { Effect, Layer, Queue } from 'effect';
import { HttpRouter, HttpServer } from 'effect/http';
import type { Accounts } from '@kestack/auth-toolkit/client';
import type { DeviceSignIn } from '@kestack/auth-toolkit/client/device';
import { SingleInstance } from '@kestack/cli-platform';
import type { Downloads, Folder } from '@kestack/cli-platform';
import { Runtime } from '@kestack/kabuki';
import manifest from '../package.json' with { type: 'json' };
import {
  describeStatus,
  Launcher,
  startableOf,
  statusOf,
} from './actor-launcher/index.ts';
import type { Pace } from './actor-launcher/index.ts';
import type { Environment } from './environment.ts';
import { forConnectServer } from './rpc/for-connect-server/index.ts';
import type { Cloud } from './services/cloud/contract/index.ts';
import type { Computer } from './services/computer/contract/index.ts';
import type { ConnectProcess } from './services/connect-process/contract/index.ts';

export type Needs =
  | Accounts
  | Cloud
  | Computer
  | ConnectProcess
  | DeviceSignIn
  | Downloads
  | Folder;

const SIGN_IN = 'Run npx @kestack/connect to sign in.';

export const running = (environment: Environment, pace: Pace) =>
  Effect.gen(function* () {
    yield* (yield* SingleInstance).claim;
    const server = yield* HttpServer.HttpServer;
    const launcher = HttpServer.formatAddress(server.address);
    yield* Effect.log(`Listening to Connect on ${launcher}`);

    const runtime = yield* Runtime.scoped(Launcher, {
      layer: Layer.succeedContext(yield* Effect.context<Needs>()),
      input: {
        version: manifest.version,
        environment: environment.name,
        cloud: environment.cloud,
        launcher,
        pace,
      },
    });
    const { root } = runtime;

    yield* Layer.build(
      HttpRouter.serve(
        forConnectServer({
          connectIsReady: Effect.suspend(() => {
            const [started] = startableOf(root);
            const connect = started && root.child('connect', started.sha256);
            return connect?.operations.reportReady() ?? Effect.void;
          }).pipe(Effect.ignore),
          checkForUpdate: Effect.ignore(root.operations.checkForUpdate()),
        }),
        { disableLogger: true, disableListenLog: true },
      ).pipe(Layer.provide(Layer.succeed(HttpServer.HttpServer)(server))),
    );

    const changes = yield* runtime.changes;
    let told = '';
    while (true) {
      const { state, ...now } = (yield* Queue.take(changes)).root;
      const status = statusOf({ ...now, state });
      const line =
        state._tag === 'SignedOut'
          ? `${state.why ?? 'This computer is signed out.'} ${SIGN_IN}`
          : status !== null
            ? describeStatus(status)
            : state._tag === 'Outdated'
              ? state.why
              : state._tag;
      if (line !== told) yield* Effect.log(line);
      told = line;
    }
  });
