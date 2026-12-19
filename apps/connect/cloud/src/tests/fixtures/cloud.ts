import { Context, Effect, Layer } from 'effect';
import { RpcClient } from 'effect/rpc';
import { vi } from 'vitest';
import { fakeGuard, fakeSignIn, fakeSigning } from '@kestack/auth-toolkit/fake';
import {
  CloudForConnectServer,
  PATH as FOR_CONNECT_SERVER,
} from '@kestack/connect-contracts/cloud/for-connect-server';
import {
  CloudForLauncher,
  PATH as FOR_LAUNCHER,
} from '@kestack/connect-contracts/cloud/for-launcher';
import { client } from '@kestack/rpc-toolkit/rpc/http';
import { Memory } from '@kestack/std-toolkit/db/memory';
import { connectTable } from '../../db/index.ts';
import type { ConnectTable } from '../../db/index.ts';
import { answering } from '../../rpc/index.ts';
import { releasesFrom } from '../../services/releases/index.ts';
import type { ReleaseList } from '../../services/releases/index.ts';

export const CLOUD = 'https://cloud.test';

let current: ReturnType<typeof answering>;
vi.stubGlobal('fetch', (input: RequestInfo | URL, init?: RequestInit) =>
  current(new Request(input, init)),
);

const release = (version: string): ReleaseList['connect'][0] => ({
  version,
  path: `/releases/connect/${version}/connect-server.mjs`,
  sha256: version,
  needsLauncher: '1.0',
});

export const startCloud = (...versions: [string, ...Array<string>]) => {
  const newestFirst = (all: typeof versions): ReleaseList => {
    const [newest, ...rest] = all;
    return {
      connect: [release(newest), ...rest.map(release)],
      launcher: { version: '1.0.0' },
    };
  };
  let releases = newestFirst(versions);
  const table = Memory.bind(connectTable).layer;
  current = answering(
    fakeGuard.rpc(),
    Layer.merge(
      table,
      releasesFrom(
        Effect.sync(() => releases),
        CLOUD,
      ),
    ),
  );
  return {
    publish: (...all: typeof versions) => {
      releases = newestFirst(all);
    },
    run: <A>(work: Effect.Effect<A, never, ConnectTable>) =>
      Effect.runPromise(Effect.provide(work, table)),
  };
};

const askedByLauncher = RpcClient.make(CloudForLauncher);
const askedByConnect = RpcClient.make(CloudForConnectServer);

class AskedCloud extends Context.Service<
  AskedCloud,
  {
    readonly launcher: Effect.Success<typeof askedByLauncher>;
    readonly connect: Effect.Success<typeof askedByConnect>;
  }
>()('AskedCloud') {}

export const computerOf = (name: string | null, signIn = 'first') => {
  const principal =
    name === null ? null : fakeSignIn(`${name}@kestack.test`, signIn);
  const signedIn = fakeSigning(
    principal && {
      ...principal,
      user: { ...principal.user, name: `${name} ${signIn}` },
    },
  );
  const cloud = Layer.effect(AskedCloud)(
    Effect.all({
      launcher: Effect.provide(
        askedByLauncher,
        client(CloudForLauncher, { url: `${CLOUD}${FOR_LAUNCHER}` }),
      ),
      connect: Effect.provide(
        askedByConnect,
        client(CloudForConnectServer, {
          url: `${CLOUD}${FOR_CONNECT_SERVER}`,
        }),
      ),
    }),
  ).pipe(Layer.provide(signedIn));
  return {
    userId: principal?.user.id ?? '',
    ask: <A, E>(work: (cloud: AskedCloud['Service']) => Effect.Effect<A, E>) =>
      Effect.runPromise(
        Effect.result(
          Effect.flatMap(AskedCloud, work).pipe(Effect.provide(cloud)),
        ),
      ),
  };
};
