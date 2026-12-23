import { Effect, Layer, Queue, Redacted } from 'effect';
import { HttpRouter, HttpServer } from 'effect/http';
import type { Accounts } from '@kestack/auth-toolkit/client';
import { DeviceSignIn } from '@kestack/auth-toolkit/client/device';
import { SingleInstance } from '@kestack/cli-platform';
import type { Downloads, Folder } from '@kestack/cli-platform';
import { connectRuntime } from '@kestack/devtools-kabuki/program';
import { Runtime } from '@kestack/kabuki';
import { makeKey } from '@kestack/rpc-toolkit/rpc/websocket';
import manifest from '../package.json' with { type: 'json' };
import {
  describeStatus,
  Launcher,
  launcherStatus,
} from './actor-launcher/index.ts';
import type { Pace } from './actor-launcher/index.ts';
import type { Environment } from './environment.ts';
import { handlersForConnectServer } from './rpc/for-connect-server/index.ts';
import type { Cloud } from './services/cloud/contract/index.ts';
import type { ConnectProcess } from './services/connect-process/contract/index.ts';

export type Needs =
  | Accounts
  | Cloud
  | ConnectProcess
  | DeviceSignIn
  | Downloads
  | Folder;

const SIGN_IN = 'Run npx @kestack/connect to sign in.';

export const runLauncher = (environment: Environment, pace: Pace) =>
  Effect.gen(function* () {
    yield* (yield* SingleInstance).claim;
    const server = yield* HttpServer.HttpServer;
    const launcher = HttpServer.formatAddress(server.address);
    yield* Effect.log(`Listening to Connect on ${launcher}`);

    const key = yield* makeKey;
    const signIns = yield* DeviceSignIn;

    const runtime = yield* Runtime.scoped(Launcher, {
      layer: Layer.succeedContext(yield* Effect.context<Needs>()),
      input: {
        version: manifest.version,
        environment: environment.name,
        cloud: environment.cloud,
        launcher,
        key,
        pace,
      },
    });
    yield* connectRuntime(runtime, { name: 'launcher' });
    const { root } = runtime;

    const setup = Effect.gen(function* () {
      const { computerId } = root.model;
      const signIn = yield* Effect.orElseSucceed(signIns.current, () => null);
      if (computerId === null || signIn === null)
        return yield* Effect.fail('This computer is signed out');
      return {
        computerId,
        token: Redacted.value(signIn.token),
        cloud: environment.cloud,
        environment: environment.name,
      };
    });

    yield* Layer.build(
      HttpRouter.serve(
        handlersForConnectServer({
          key,
          setup,
          checkWithCloud: Effect.ignore(root.operations.checkWithCloud()),
        }),
        { disableLogger: true, disableListenLog: true },
      ),
    );

    const changes = yield* runtime.changes;
    let told = '';
    while (true) {
      const { state, ...now } = (yield* Queue.take(changes)).root;
      const status = launcherStatus({ ...now, state });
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
