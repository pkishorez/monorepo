import { Effect, Layer, Queue, Redacted } from 'effect';
import { HttpRouter, HttpServer } from 'effect/http';
import type { Accounts } from '@kestack/auth-toolkit/client';
import { DeviceSignIn } from '@kestack/auth-toolkit/client/device';
import { Folder, SingleInstance } from '@kestack/cli-platform';
import type { Downloads } from '@kestack/cli-platform';
import { connectRuntime } from '@kestack/devtools-kabuki/program';
import { Runtime } from '@kestack/kabuki';
import { makeKey } from '@kestack/rpc-toolkit/rpc/websocket';
import manifest from '../../package.json' with { type: 'json' };
import {
  describeStatus,
  Launcher,
  launcherStatus,
  userFolder,
} from './actor-launcher/index.ts';
import type { Pace } from './actor-launcher/index.ts';
import { handlersForConnectServer } from './rpc/for-connect-server/index.ts';
import type { Cloud } from '../services/cloud/contract/index.ts';
import type { ConnectProcess } from './services/connect-process/contract/index.ts';

type Needs =
  | Accounts
  | Cloud
  | ConnectProcess
  | DeviceSignIn
  | Downloads
  | Folder;

const SIGN_IN = 'Run npx @kestack/connect to sign in.';

export const runLauncher = ({
  environment,
  name,
  pace,
}: {
  readonly environment: { readonly name: string; readonly cloud: string };
  readonly name: string;
  readonly pace: Pace;
}) =>
  Effect.gen(function* () {
    yield* (yield* SingleInstance).claim;
    const server = yield* HttpServer.HttpServer;
    const launcher = HttpServer.formatAddress(server.address);
    yield* Effect.log(`Listening to Connect on ${launcher}`);

    const key = yield* makeKey;
    const signIns = yield* DeviceSignIn;
    const folder = yield* Folder;

    const runtime = yield* Runtime.scoped(Launcher, {
      layer: Layer.succeedContext(yield* Effect.context<Needs>()),
      input: {
        name,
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
      const { model, state } = root;
      const signIn = yield* Effect.orElseSucceed(signIns.current, () => null);
      if (
        model.computerId === null ||
        model.downloaded === null ||
        state._tag !== 'SignedIn' ||
        signIn?.id !== state.signIn.id
      )
        return yield* Effect.fail('This computer is signed out');
      return {
        computerId: model.computerId,
        name,
        token: Redacted.value(signIn.token),
        cloud: environment.cloud,
        environment: environment.name,
        folder: yield* Effect.mapError(
          folder.path('.'),
          ({ message }) => message,
        ),
        userFolder: userFolder(state.signIn),
        serverSha256: model.downloaded.sha256,
      };
    });

    yield* Layer.build(
      HttpRouter.serve(
        handlersForConnectServer({
          key,
          setup,
          checkWithCloud: Effect.ignore(root.operations.checkWithCloud()),
          offerTools: (tools) =>
            Effect.ignore(root.operations.offerTools(tools)),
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
            : state._tag;
      if (line !== told) yield* Effect.log(line);
      told = line;
    }
  });
