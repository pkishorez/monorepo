import { Effect, Layer, Schema, type Scope } from 'effect';
import { RpcClient } from 'effect/rpc';
import { client as httpClient } from '@kestack/rpc-toolkit/rpc/http';
import { IdbStore } from '@kestack/std-toolkit/replica/idb';
import { type PageAt, pageId } from '@kestack/connect-protocol/forward';
import { REACH_PATH, ReachApi } from '../../server/rpc/reach/contract/index.ts';
import { browserCodeCache, loadCode } from './code.ts';
import { linkOver } from './link.ts';
import { type ReachRefused, reachLoop, storageMemory } from './reach.ts';
import { lend, type SharedLoaders } from './shared.ts';
import type { PageSource } from './ui-host.ts';

export const AUTH_PATH = '/auth';

const REACH_KEPT = 'connect-page:reach';

const STORE = 'connect-page';

const AuthInfo = Schema.Struct({ url: Schema.String });

export const refusedOf = (error: unknown): ReachRefused => {
  const tag =
    typeof error === 'object' && error !== null && '_tag' in error
      ? error._tag
      : null;
  return tag === 'Unauthenticated' || tag === 'AccountChanged'
    ? 'SignedOut'
    : tag === 'NotAPage'
      ? 'NotAPage'
      : 'Unreachable';
};

export const signInUrl = (authUrl: string, returnTo: string) => {
  const login = new URL('/login', authUrl);
  login.searchParams.set('return_to', returnTo);
  return login.toString();
};

const signInAt = (connect: string) =>
  Effect.tryPromise(async () => {
    const response = await fetch(`${connect}${AUTH_PATH}`);
    const info = Schema.decodeUnknownSync(AuthInfo)(await response.json());
    return signInUrl(info.url, location.href);
  }).pipe(Effect.orElseSucceed(() => null));

const reachAt = (connect: string) =>
  Effect.gen(function* () {
    const protocol = yield* Layer.build(
      httpClient(ReachApi, {
        url: `${connect}${REACH_PATH}`,
        credentials: 'include',
      }),
    );
    const client = yield* RpcClient.make(ReachApi).pipe(
      Effect.provideContext(protocol),
    );
    return client.Reach().pipe(Effect.mapError(refusedOf));
  });

export interface ConnectOptions {
  readonly page: PageAt;
  readonly connect: string;
  readonly shared: SharedLoaders;
}

const storage = () => {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
};

export const connectSource = (
  options: ConnectOptions,
): Effect.Effect<PageSource, never, Scope.Scope> =>
  Effect.gen(function* () {
    const { connect, page } = options;
    const ask = yield* reachAt(connect);
    const loop = yield* reachLoop({
      ask,
      signIn: signInAt(connect),
      memory: storageMemory(storage(), REACH_KEPT),
    });
    const lender = lend(options.shared);
    return {
      plugin: pageId(page),
      reaching: loop.reaching,
      reask: loop.reask,
      link: linkOver({ reaching: loop.reaching, reask: loop.reask }),
      load: (code, reached) =>
        loadCode({ lender, cache: browserCodeCache }, code, reached),
      store: IdbStore.make({ name: STORE }),
      statusPage: (computer) =>
        `${connect}/computers/${encodeURIComponent(computer)}/plugins/${pageId(page)}`,
    };
  });
