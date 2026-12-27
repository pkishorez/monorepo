import { createServer } from 'node:http';
import { NodeHttpServer } from '@effect/platform-node';
import { Effect, Layer, Ref } from 'effect';
import { HttpRouter, HttpServer } from 'effect/http';
import { RpcClient } from 'effect/rpc';
import { expect, it } from 'vitest';
import {
  LauncherForConnectServer,
  PATH,
  PROVIDED,
} from '@kestack/connect-contracts/launcher/for-connect-server';
import { client } from '@kestack/rpc-toolkit/rpc/http';
import { about } from '../about.ts';
import { handlersForConnectServer } from '../index.ts';

const KEY = 'the-key';

const setup = {
  computerId: 'ada-macbook',
  name: 'MacBook',
  token: 'ada-token',
  cloud: 'https://connect.test',
  environment: 'test',
  folder: '/connect',
  userFolder: 'users/ada',
  serverSha256: 'aaaa',
};

const listening = NodeHttpServer.layer(createServer, {
  host: '127.0.0.1',
  port: 0,
});

const launcherClient = RpcClient.make(LauncherForConnectServer);

const asked = <A, E>(
  launcher: Parameters<typeof handlersForConnectServer>[0],
  ask: (answerer: Effect.Success<typeof launcherClient>) => Effect.Effect<A, E>,
) =>
  HttpServer.addressFormattedWith((url) =>
    launcherClient.pipe(
      Effect.flatMap(ask),
      Effect.scoped,
      Effect.provide(
        client(LauncherForConnectServer, { url: `${url}${PATH}` }),
      ),
    ),
  ).pipe(
    Effect.provide(
      HttpRouter.serve(handlersForConnectServer(launcher), {
        disableLogger: true,
        disableListenLog: true,
      }).pipe(Layer.provideMerge(listening)),
    ),
    Effect.runPromise,
  );

const signedIn = {
  key: KEY,
  setup: Effect.succeed(setup),
  checkWithCloud: Effect.void,
  offerTools: () => Effect.void,
};

it('tells the Connect server about itself', async () => {
  expect(await asked(signedIn, (launcher) => launcher.About())).toEqual({
    ...about,
    ...PROVIDED,
  });
});

it('gives Connect its setup only with the key it was started with', async () => {
  expect(
    await asked(signedIn, (launcher) => launcher['Setup.Get']({ key: KEY })),
  ).toEqual(setup);
  expect(
    await asked(signedIn, (launcher) =>
      Effect.flip(launcher['Setup.Get']({ key: 'guess' })),
    ),
  ).toMatchObject({ _tag: 'Refused' });
});

it('refuses the setup, saying why, while the computer is signed out', async () => {
  const signedOut = {
    ...signedIn,
    setup: Effect.fail('This computer is signed out'),
  };
  expect(
    await asked(signedOut, (launcher) =>
      Effect.flip(launcher['Setup.Get']({ key: KEY })),
    ),
  ).toMatchObject({ _tag: 'Refused', why: 'This computer is signed out' });
});

it('checks with Cloud each time Connect asks', async () => {
  const checks = Ref.makeUnsafe(0);
  await asked(
    { ...signedIn, checkWithCloud: Ref.update(checks, (n) => n + 1) },
    (launcher) =>
      Effect.andThen(launcher['Cloud.Check'](), launcher['Cloud.Check']()),
  );
  expect(Ref.getUnsafe(checks)).toBe(2);
});

it('takes the tools only from the Connect it started', async () => {
  const taken = Ref.makeUnsafe<unknown>(null);
  const tools = { url: 'http://127.0.0.1:4000/mcp', key: 'tools' };
  const launcher = {
    ...signedIn,
    offerTools: (offered: typeof tools) => Ref.set(taken, offered),
  };
  await asked(launcher, ({ 'Tools.Offer': offer }) =>
    Effect.flip(offer({ key: 'guess', tools })),
  );
  expect(Ref.getUnsafe(taken)).toBeNull();
  await asked(launcher, ({ 'Tools.Offer': offer }) =>
    offer({ key: KEY, tools }),
  );
  expect(Ref.getUnsafe(taken)).toEqual(tools);
});
