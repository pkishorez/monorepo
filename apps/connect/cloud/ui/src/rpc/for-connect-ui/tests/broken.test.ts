import { Effect, Exit, Layer, Option, Stream } from 'effect';
import type { RpcGroup } from 'effect/rpc';
import { Rpc, RpcClient } from 'effect/rpc';
import { expect, it } from 'vitest';
import { CloudUiForConnectUi } from '@kestack/connect-contracts/cloud-ui/for-connect-ui';
import { client } from '@kestack/rpc-toolkit/rpc/message-port';
import { Cloud } from '../../../services/cloud/contract/index.ts';
import { serveConnectUi } from '../index.ts';

const AnotherVersion = CloudUiForConnectUi.add(Rpc.make('GetSetup'));

const host = {
  serverSha256: 'server-1',
  accounts: Stream.empty,
  addAccount: Effect.void,
  switchAccount: () => Effect.void,
  signOut: Effect.void,
  signOutAll: Effect.void,
  checkRelease: Effect.void,
};

const cloud = Layer.succeed(Cloud)({
  release: Effect.die('Not asked here'),
  update: Effect.die('Not asked here'),
  askForConnectUi: () => Effect.die('Not asked here'),
});

const whenItAsks = (
  asks: (
    page: RpcClient.RpcClient<RpcGroup.Rpcs<typeof AnotherVersion>, unknown>,
  ) => Effect.Effect<unknown, unknown>,
) =>
  Effect.gen(function* () {
    const { port1, port2 } = new MessageChannel();
    const { broken } = yield* serveConnectUi(host, port1);
    const protocol = yield* Layer.build(client(AnotherVersion, port2));
    const page = yield* RpcClient.make(AnotherVersion).pipe(
      Effect.provideContext(protocol),
    );
    yield* Effect.exit(asks(page));
    const heard = yield* Effect.exit(Effect.timeoutOption(broken, 50));
    port1.close();
    port2.close();
    return Exit.isFailure(heard);
  }).pipe(Effect.scoped, Effect.provide(cloud), Effect.runPromise);

it('knows a Connect UI is broken when it can’t even open with what this page answers', async () => {
  expect(await whenItAsks((page) => page.GetSetup())).toBe(true);
});

it('leaves alone one that opened, whatever it asks later', async () => {
  expect(
    await whenItAsks((page) =>
      Effect.andThen(page['Release.Get'](), page.GetSetup()),
    ),
  ).toBe(false);
});

it('is ready only once Connect says so', () =>
  Effect.gen(function* () {
    const { port1, port2 } = new MessageChannel();
    const { ready } = yield* serveConnectUi(host, port1);
    const isReady = Effect.map(Effect.timeoutOption(ready, 50), Option.isSome);
    const protocol = yield* Layer.build(client(CloudUiForConnectUi, port2));
    const page = yield* RpcClient.make(CloudUiForConnectUi).pipe(
      Effect.provideContext(protocol),
    );
    yield* page['Release.Get']();
    expect(yield* isReady).toBe(false);
    yield* page['Screen.Ready']();
    expect(yield* isReady).toBe(true);
    port1.close();
    port2.close();
  }).pipe(Effect.scoped, Effect.provide(cloud), Effect.runPromise));
