import { createServer } from 'node:http';
import { NodeHttpServer } from '@effect/platform-node';
import { Effect, Schema, Stream } from 'effect';
import type { Scope } from 'effect';
import { HttpServer } from 'effect/http';
import { RpcClient } from 'effect/rpc';
import { expect, it } from 'vitest';
import {
  LauncherForConnectServer,
  PATH,
} from '@kestack/connect-contracts/launcher/for-connect-server';
import { client } from '@kestack/rpc-toolkit/rpc/http';
import { running } from '../running.ts';
import type { Needs } from '../running.ts';
import { world } from '../world.ts';
import type { SingleInstance } from '@kestack/cli-platform';
import { input } from './fixtures/input.ts';

const launcher = running(
  { name: 'test', cloud: input.cloud, auth: 'https://auth.test' },
  input.pace,
);

const listening = NodeHttpServer.layer(createServer, {
  host: '127.0.0.1',
  port: 0,
});

const StatusFile = Schema.fromJsonString(
  Schema.Struct({
    connect: Schema.NullOr(
      Schema.Struct({ version: Schema.String, status: Schema.String }),
    ),
  }),
);

const FolderState = Schema.Struct({
  files: Schema.Struct({ 'status.json': Schema.optionalKey(StatusFile) }),
});

const saysStatus = (wanted: string) =>
  world.fakes.pipe(
    Stream.map((fakes) => {
      const { files } = Schema.decodeUnknownSync(FolderState)(
        fakes.find(({ name }) => name === 'folder')?.value,
      );
      const connect = files['status.json']?.connect;
      return `${connect?.version} ${connect?.status}`;
    }),
    Stream.filter((status) => status === wanted),
    Stream.runHead,
    Effect.timeout('4 seconds'),
  );

const press = (fake: string, control: string, payload = {}) =>
  world.control(fake, control, payload);

const signedIn = press('signIn', 'SignInElsewhere', { email: 'ada', name: '' });

const inWorld = <A, E>(
  work: Effect.Effect<
    A,
    E,
    HttpServer.HttpServer | Needs | Scope.Scope | SingleInstance
  >,
) =>
  Effect.runPromise(
    Effect.scoped(work).pipe(Effect.provide([world.layer, listening])),
  );

const asConnect = <A, E>(
  ask: (launcher: {
    readonly ready: Effect.Effect<void, unknown>;
    readonly check: Effect.Effect<void, unknown>;
  }) => Effect.Effect<A, E>,
) =>
  HttpServer.addressFormattedWith((url) =>
    RpcClient.make(LauncherForConnectServer).pipe(
      Effect.flatMap((answerer) =>
        ask({
          ready: answerer.ReportReady(),
          check: answerer.CheckForUpdate(),
        }),
      ),
      Effect.scoped,
      Effect.provide(
        client(LauncherForConnectServer, { url: `${url}${PATH}` }),
      ),
    ),
  );

it('hears from Connect that it is ready, and that it wants an update', () =>
  inWorld(
    Effect.gen(function* () {
      yield* signedIn;
      yield* Effect.forkScoped(launcher);
      yield* saysStatus('1.4.0 Starting');
      yield* asConnect(({ ready }) => ready);
      yield* saysStatus('1.4.0 Running');
      yield* press('cloud', 'ChooseConnect', { version: '1.5.0' });
      yield* asConnect(({ check }) => check);
      yield* saysStatus('1.5.0 Starting');
    }),
  ));

const installThenStop = Effect.gen(function* () {
  yield* signedIn;
  yield* Effect.scoped(
    Effect.andThen(Effect.forkScoped(launcher), saysStatus('1.4.0 Starting')),
  );
  yield* press('folder', 'DeleteFile', { name: 'status.json' });
});

it('starts the last Connect it installed, without the internet', () =>
  inWorld(
    Effect.gen(function* () {
      yield* installThenStop;
      yield* press('network', 'GoOffline');
      yield* Effect.forkScoped(launcher);
      yield* saysStatus('1.4.0 Starting');
    }),
  ));

it('starts the last Connect it installed, while a newer one does not download', () =>
  inWorld(
    Effect.gen(function* () {
      yield* installThenStop;
      yield* press('cloud', 'ChooseConnect', { version: '1.5.0' });
      yield* press('downloads', 'DamageDownloads');
      yield* Effect.forkScoped(launcher);
      yield* saysStatus('1.4.0 Starting');
      yield* press('downloads', 'LetDownloadsArrive');
      yield* saysStatus('1.5.0 Starting');
    }),
  ));

it('does not run beside another Launcher', async () => {
  const refused = await inWorld(
    Effect.andThen(
      press('singleInstance', 'StartAnother'),
      Effect.flip(launcher),
    ),
  );
  expect(refused._tag).toBe('AlreadyRunning');
});
