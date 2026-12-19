import { createServer } from 'node:http';
import { NodeHttpServer } from '@effect/platform-node';
import { Effect, Schema, Stream } from 'effect';
import type { Scope } from 'effect';
import type { HttpServer } from 'effect/http';
import { RpcClient } from 'effect/rpc';
import { expect, it } from 'vitest';
import {
  LauncherForConnectServer,
  PATH,
} from '@kestack/connect-contracts/launcher/for-connect-server';
import type { SingleInstance } from '@kestack/cli-platform';
import { client } from '@kestack/rpc-toolkit/rpc/http';
import { running } from '../running.ts';
import type { Needs } from '../running.ts';
import { world } from '../world.ts';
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

const ConnectProcessState = Schema.Struct({
  env: Schema.NullOr(
    Schema.Struct({ LAUNCHER_URL: Schema.String, LAUNCHER_KEY: Schema.String }),
  ),
});

const fakeOf = (name: string) =>
  Effect.map(Stream.runHead(world.fakes), (fakes) =>
    fakes._tag === 'Some'
      ? fakes.value.find((fake) => fake.name === name)?.value
      : undefined,
  );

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

const startedWith = Effect.map(
  fakeOf('connectProcess'),
  (state) => Schema.decodeUnknownSync(ConnectProcessState)(state).env,
);

const launcherClient = RpcClient.make(LauncherForConnectServer);

const askLauncher = <A, E>(
  url: string,
  ask: (launcher: Effect.Success<typeof launcherClient>) => Effect.Effect<A, E>,
) =>
  launcherClient.pipe(
    Effect.flatMap(ask),
    Effect.scoped,
    Effect.provide(client(LauncherForConnectServer, { url: `${url}${PATH}` })),
  );

it('gives Connect its setup only with the key it was started with', () =>
  inWorld(
    Effect.gen(function* () {
      yield* signedIn;
      yield* Effect.forkScoped(launcher);
      yield* saysStatus('1.4.0 Running');
      const env = yield* startedWith;
      expect(env).not.toBeNull();
      const { LAUNCHER_URL, LAUNCHER_KEY } = env!;
      const setup = yield* askLauncher(LAUNCHER_URL, (asked) =>
        asked.GetSetup({ key: LAUNCHER_KEY }),
      );
      expect(setup).toMatchObject({
        computerId: expect.any(String) as string,
        token: expect.any(String) as string,
        cloud: input.cloud,
        environment: 'test',
      });
      const refused = yield* Effect.flip(
        askLauncher(LAUNCHER_URL, (asked) => asked.GetSetup({ key: 'guess' })),
      );
      expect(refused).toMatchObject({ _tag: 'Refused' });
    }),
  ));

it('checks with Cloud when Connect asks', () =>
  inWorld(
    Effect.gen(function* () {
      yield* signedIn;
      yield* Effect.forkScoped(launcher);
      yield* saysStatus('1.4.0 Running');
      yield* press('cloud', 'ChooseConnect', { version: '1.5.0' });
      const { LAUNCHER_URL } = (yield* startedWith)!;
      yield* askLauncher(LAUNCHER_URL, (asked) => asked.CheckWithCloud());
      yield* saysStatus('1.5.0 Running');
    }),
  ));

const installThenStop = Effect.gen(function* () {
  yield* signedIn;
  yield* Effect.scoped(
    Effect.andThen(Effect.forkScoped(launcher), saysStatus('1.4.0 Running')),
  );
  yield* press('folder', 'DeleteFile', { name: 'status.json' });
});

it('starts the last Connect it installed, without the internet', () =>
  inWorld(
    Effect.gen(function* () {
      yield* installThenStop;
      yield* press('network', 'GoOffline');
      yield* Effect.forkScoped(launcher);
      yield* saysStatus('1.4.0 Running');
    }),
  ));

it('starts the last Connect it installed, while a newer one does not download', () =>
  inWorld(
    Effect.gen(function* () {
      yield* installThenStop;
      yield* press('cloud', 'ChooseConnect', { version: '1.5.0' });
      yield* press('downloads', 'DamageDownloads');
      yield* Effect.forkScoped(launcher);
      yield* saysStatus('1.4.0 Running');
      yield* press('downloads', 'LetDownloadsArrive');
      yield* saysStatus('1.5.0 Running');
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
