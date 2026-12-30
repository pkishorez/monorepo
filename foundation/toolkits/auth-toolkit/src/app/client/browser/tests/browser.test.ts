import { Memory } from '@kestack/std-toolkit/db/memory';
import { Effect, Exit, Fiber, Layer, Schema, type Scope, Stream } from 'effect';
import { TestClock } from 'effect/testing';
import { NodeHttpPlatform, NodeServices } from '@effect/platform-node';
import { Etag, FetchHttpClient } from 'effect/http';
import {
  HttpApi,
  HttpApiBuilder,
  HttpApiClient,
  HttpApiEndpoint,
  HttpApiGroup,
  HttpApiTest,
} from 'effect/http-api';
import {
  client as httpClient,
  server as httpServer,
} from '@kestack/rpc-toolkit/rpc/http';
import { client as inProcessClient } from '@kestack/rpc-toolkit/rpc/in-process';
import { ReopenWhen } from '@kestack/rpc-toolkit/rpc';
import { Rpc, RpcClient, RpcGroup } from 'effect/rpc';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  EXPECT_USER,
  httpMiddleware,
  type Principal,
  rpcMiddleware,
  User,
  AccountChanged,
} from '../../../guard/index.js';
import { Accounts, AccountsState } from '../../accounts/index.js';
import {
  browser,
  browserAccountsTable,
  rememberedAccounts,
  type SignInSheet,
} from '../index.js';

const url = 'https://auth.example.com';

const pageAt = (href: string, assign: (to: string) => void) =>
  Object.assign(new EventTarget(), { location: { href, assign } });
const ada = {
  id: 'ada',
  email: 'ada@x.com',
  name: 'Ada',
  image: null,
};
const bob = {
  id: 'bob',
  email: 'bob@x.com',
  name: 'Bob',
  image: 'b.png',
};
const carol = {
  id: 'carol',
  email: 'carol@x.com',
  name: 'Carol',
  image: null,
};
type Account = {
  readonly id: string;
  readonly email: string;
  readonly name: string;
  readonly image: string | null;
};

const fakeAuthWorker = (
  accounts: Account[] = [ada, bob],
  active: string | null = 'bob',
) => {
  const cookie = { accounts, active };
  const calls: Array<{
    method: string;
    path: string;
    body?: unknown;
    credentials?: RequestCredentials | undefined;
  }> = [];
  const json = (body: unknown, status = 200) => Response.json(body, { status });
  const fetch: typeof globalThis.fetch = async (input, init) => {
    const request = new Request(input, init);
    const path = new URL(request.url).pathname.replace('/api/auth', '');
    const body =
      request.method === 'POST'
        ? ((await request.json()) as { userId?: string })
        : undefined;
    calls.push({
      method: request.method,
      path,
      ...(body ? { body } : {}),
      credentials: init?.credentials,
    });
    const has = (userId?: string) =>
      cookie.accounts.some(({ id }) => id === userId);
    switch (`${request.method} ${path}`) {
      case 'GET /accounts':
        return json({
          active: cookie.active,
          accounts: cookie.accounts.map(({ id, email, name, image }) => ({
            id,
            email,
            name,
            image,
          })),
        });
      case 'POST /accounts/switch':
        if (!has(body?.userId)) {
          return json(
            {
              error: 'account_not_signed_in',
              message: 'That account is not signed in on this browser.',
            },
            403,
          );
        }
        cookie.active = body!.userId!;
        return json({ active: cookie.active });
      case 'POST /accounts/sign-out': {
        cookie.accounts = cookie.accounts.filter(
          ({ id }) => id !== body?.userId,
        );
        if (cookie.active === body?.userId) {
          cookie.active = cookie.accounts[0]?.id ?? null;
        }
        return json({ active: cookie.active });
      }
      case 'POST /sign-in/social':
        return json({
          url: 'https://accounts.google.com/o/oauth2/auth?state=s',
          redirect: true,
        });
      case 'POST /native/redeem':
        cookie.accounts = [...cookie.accounts, carol];
        cookie.active = carol.id;
        return json({ active: carol.id });
      case 'POST /sign-out':
        cookie.accounts = [];
        cookie.active = null;
        return json({ success: true });
      default:
        return json({}, 404);
    }
  };
  return {
    fetch,
    calls,
    cookie,
    reads: () => calls.filter(({ path }) => path === '/accounts').length,
  };
};

type Worker = ReturnType<typeof fakeAuthWorker>;

const layerOf = (
  worker: Pick<Worker, 'fetch'>,
  cache?: Parameters<typeof browser>[0]['cache'],
) =>
  browser({ url, ...(cache ? { cache } : {}) }).pipe(
    Layer.provide(Layer.succeed(FetchHttpClient.Fetch, worker.fetch)),
  );

const run = <A, E>(
  worker: Pick<Worker, 'fetch'>,
  effect: Effect.Effect<A, E, Accounts | Scope.Scope>,
  cache?: Parameters<typeof browser>[0]['cache'],
) =>
  Effect.runPromise(
    Effect.scoped(effect).pipe(Effect.provide(layerOf(worker, cache))),
  );

const runExit = <A, E>(
  worker: Pick<Worker, 'fetch'>,
  effect: Effect.Effect<A, E, Accounts | Scope.Scope>,
) =>
  Effect.runPromiseExit(
    Effect.scoped(effect).pipe(Effect.provide(layerOf(worker))),
  );

const settled = Effect.flatMap(Accounts, ({ state }) =>
  state.pipe(
    Stream.filter((state) => state._tag !== 'Checking'),
    Stream.runHead,
    Effect.map((state) => (state._tag === 'Some' ? state.value : undefined)),
  ),
);

const until = (
  accounts: Accounts['Service'],
  holds: (state: AccountsState) => boolean,
) => accounts.state.pipe(Stream.filter(holds), Stream.runHead);

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('browser', () => {
  it('gives up on a check that hangs, so the next one is asked', async () => {
    const worker = fakeAuthWorker();
    let hangs = true;
    const hanging = {
      fetch: ((input, init) =>
        hangs
          ? new Promise(() => {})
          : worker.fetch(input, init)) as typeof globalThis.fetch,
    };
    const again = await Effect.runPromise(
      Effect.gen(function* () {
        const accounts = yield* Accounts;
        yield* TestClock.adjust('1 second');
        hangs = false;
        const again = yield* Effect.forkChild(accounts.check);
        yield* TestClock.adjust('15 seconds');
        return yield* Fiber.join(again);
      }).pipe(
        Effect.scoped,
        Effect.provide(layerOf(hanging)),
        Effect.provide(TestClock.layer()),
      ),
    );
    expect(again).toMatchObject({ _tag: 'SignedIn', active: { id: 'bob' } });
  });

  it('checks on start with the cookie, and lists Accounts without tokens', async () => {
    const worker = fakeAuthWorker();
    const [first, state] = await run(
      worker,
      Effect.gen(function* () {
        const first = yield* (yield* Accounts).current;
        return [first, yield* settled] as const;
      }),
    );
    expect(first).toEqual(AccountsState.Checking({}));
    expect(state).toEqual(
      AccountsState.SignedIn({ active: bob, accounts: [ada, bob] }),
    );
    expect(worker.calls).toEqual([
      { method: 'GET', path: '/accounts', credentials: 'include' },
    ]);
  });

  it('has live connections reopen when the Active Account changes, not when it is first known', async () => {
    const reopened: Array<unknown> = [];
    const counts = await run(
      fakeAuthWorker(),
      Effect.gen(function* () {
        const accounts = yield* Accounts;
        yield* Effect.forkScoped(
          Stream.runForEach(yield* ReopenWhen, (to) =>
            Effect.sync(() => reopened.push(to)),
          ),
        );
        yield* settled;
        yield* accounts.check;
        yield* Effect.sleep('10 millis');
        const known = reopened.length;
        yield* accounts.switchTo('ada');
        yield* Effect.sleep('10 millis');
        const switched = reopened.length;
        yield* accounts.signOutAll;
        yield* Effect.sleep('10 millis');
        return [known, switched, reopened.length];
      }),
    );
    expect(counts).toEqual([0, 1, 2]);
  });

  it('opens at once from the cache with the last Active Account, then confirms', async () => {
    const cache = Memory.bind(browserAccountsTable).layer;
    await run(fakeAuthWorker(), settled, cache);

    const worker = fakeAuthWorker([ada, bob], 'ada');
    const states = await run(
      worker,
      Effect.flatMap(Accounts, ({ state }) =>
        state.pipe(Stream.take(2), Stream.runCollect),
      ),
      cache,
    );
    expect(states).toEqual([
      AccountsState.Checking({ last: bob }),
      AccountsState.SignedIn({ active: ada, accounts: [ada, bob] }),
    ]);
  });

  it('opens from the Account last signed in after a signed-out answer, and from nothing after a sign-out', async () => {
    const cache = Memory.bind(browserAccountsTable).layer;
    const worker = fakeAuthWorker();
    await run(
      worker,
      Effect.gen(function* () {
        const accounts = yield* Accounts;
        yield* settled;
        worker.cookie.accounts = [];
        worker.cookie.active = null;
        yield* accounts.check;
      }),
      cache,
    );
    worker.cookie.accounts = [ada, bob];
    worker.cookie.active = 'bob';
    const [first] = await run(
      worker,
      Effect.gen(function* () {
        const first = yield* (yield* Accounts).current;
        yield* settled;
        yield* (yield* Accounts).signOutAll;
        return [first] as const;
      }),
      cache,
    );
    expect(first).toEqual(AccountsState.Checking({ last: bob }));
    const afterSignOut = await run(
      worker,
      Effect.flatMap(Accounts, ({ current }) => current),
      cache,
    );
    expect(afterSignOut).toEqual(AccountsState.Checking({}));
  });

  it('switches, signs one Account out, and signs every Account out', async () => {
    const worker = fakeAuthWorker();
    const [switched, signedOut, none] = await run(
      worker,
      Effect.gen(function* () {
        const accounts = yield* Accounts;
        yield* settled;
        yield* accounts.switchTo('ada');
        const switched = yield* accounts.current;
        yield* accounts.signOut();
        const signedOut = yield* accounts.current;
        yield* accounts.signOutAll;
        return [switched, signedOut, yield* accounts.current] as const;
      }),
    );
    expect(switched).toEqual(
      AccountsState.SignedIn({ active: ada, accounts: [ada, bob] }),
    );
    expect(signedOut).toEqual(
      AccountsState.SignedIn({ active: bob, accounts: [bob] }),
    );
    expect(none).toEqual(AccountsState.SignedOut({ accounts: [] }));
    expect(
      worker.calls
        .filter(({ method }) => method === 'POST')
        .map(({ path, body }) => [path, body]),
    ).toEqual([
      ['/accounts/switch', { userId: 'ada' }],
      ['/accounts/sign-out', { userId: 'ada' }],
      ['/sign-out', {}],
    ]);
  });

  it('shows a switch under way, then the Account it made active', async () => {
    const seen = await run(
      fakeAuthWorker(),
      Effect.gen(function* () {
        const accounts = yield* Accounts;
        yield* settled;
        const states = yield* Effect.forkChild(
          accounts.state.pipe(Stream.take(3), Stream.runCollect),
        );
        yield* Effect.yieldNow;
        yield* accounts.switchTo('ada');
        return yield* Fiber.join(states);
      }),
    );
    expect(seen).toEqual([
      AccountsState.SignedIn({ active: bob, accounts: [ada, bob] }),
      AccountsState.SignedIn({
        active: bob,
        accounts: [ada, bob],
        switchingTo: ada,
      }),
      AccountsState.SignedIn({ active: ada, accounts: [ada, bob] }),
    ]);
  });

  it('says what the Auth Worker refused, and tells unavailable from unreachable', async () => {
    const refused = await runExit(
      fakeAuthWorker(),
      Effect.flatMap(Accounts, (accounts) => accounts.switchTo('nobody')),
    );
    expect(refused).toMatchObject(
      Exit.fail({
        _tag: 'AuthWorkerRejected',
        status: 403,
        reason: 'That account is not signed in on this browser.',
      }),
    );

    const down = await runExit(
      { fetch: async () => new Response('Bad gateway', { status: 502 }) },
      Effect.flatMap(Accounts, (accounts) => accounts.check),
    );
    expect(down).toMatchObject(
      Exit.fail({
        _tag: 'AuthWorkerUnavailable',
        kind: 'server-error',
        status: 502,
      }),
    );

    const offline = await runExit(
      {
        fetch: async () => {
          throw new TypeError('fetch failed');
        },
      },
      Effect.flatMap(Accounts, (accounts) => accounts.check),
    );
    expect(offline).toMatchObject(
      Exit.fail({ _tag: 'AuthWorkerUnavailable', kind: 'unreachable', url }),
    );

    const garbled = await runExit(
      { fetch: async () => Response.json({ accounts: 'many' }) },
      Effect.flatMap(Accounts, (accounts) => accounts.check),
    );
    expect(garbled).toMatchObject(
      Exit.fail({ _tag: 'AuthWorkerUnavailable', kind: 'unreadable' }),
    );
  });

  it('leaves for the Login Screen, coming back here, adding an Account when signed in', async () => {
    const assign = vi.fn();
    vi.stubGlobal(
      'window',
      pageAt('https://app.example.com/notes?id=1', assign),
    );
    const signIn = Effect.gen(function* () {
      const accounts = yield* Accounts;
      yield* settled;
      const fiber = yield* Effect.forkChild(accounts.signIn(), {
        startImmediately: true,
      });
      yield* Effect.sleep(1);
      expect(fiber.pollUnsafe()).toBeUndefined();
      yield* Fiber.interrupt(fiber);
    });

    await run(fakeAuthWorker(), signIn);
    await run(fakeAuthWorker([], null), signIn);

    expect(assign.mock.calls.map(([to]) => to)).toEqual([
      `${url}/login?return_to=${encodeURIComponent('https://app.example.com/notes?id=1')}&add_account=1`,
      `${url}/login?return_to=${encodeURIComponent('https://app.example.com/notes?id=1')}`,
    ]);
  });

  it('comes back where the Layer says, unless a sign-in names its own place', async () => {
    const assign = vi.fn();
    vi.stubGlobal(
      'window',
      pageAt('https://app.example.com/notes?id=1', assign),
    );
    const home = 'https://app.example.com/';
    const leave = (options?: { readonly returnTo: string }) =>
      Effect.gen(function* () {
        const accounts = yield* Accounts;
        yield* settled;
        const fiber = yield* Effect.forkChild(accounts.signIn(options), {
          startImmediately: true,
        });
        yield* Effect.sleep(1);
        yield* Fiber.interrupt(fiber);
      });
    const layer = browser({ url, returnTo: home }).pipe(
      Layer.provide(
        Layer.succeed(FetchHttpClient.Fetch, fakeAuthWorker().fetch),
      ),
    );
    for (const signIn of [
      leave(),
      leave({ returnTo: 'https://app.example.com/a/ada' }),
    ])
      await Effect.runPromise(
        Effect.scoped(signIn).pipe(Effect.provide(layer)),
      );

    expect(assign.mock.calls.map(([to]) => to)).toEqual([
      `${url}/login?return_to=${encodeURIComponent(home)}&add_account=1`,
      `${url}/login?return_to=${encodeURIComponent('https://app.example.com/a/ada')}&add_account=1`,
    ]);
  });

  it('signs in with Google at once, from the app’s page, as the Login Screen does, adding an Account when signed in', async () => {
    const assign = vi.fn();
    vi.stubGlobal('window', pageAt('https://app.example.com/a/ada', assign));
    const back = 'https://app.example.com/a/ada';
    const signIn = Effect.gen(function* () {
      const accounts = yield* Accounts;
      yield* settled;
      const fiber = yield* Effect.forkChild(
        accounts.signIn({ provider: 'google', returnTo: back }),
        { startImmediately: true },
      );
      yield* Effect.sleep(5);
      expect(fiber.pollUnsafe()).toBeUndefined();
      yield* Fiber.interrupt(fiber);
    });
    const signedIn = fakeAuthWorker();
    const signedOut = fakeAuthWorker([], null);
    await run(signedIn, signIn);
    await run(signedOut, signIn);

    const login = `${url}/login?return_to=${encodeURIComponent(back)}`;
    const asked = (worker: Worker) =>
      worker.calls.filter(({ path }) => path === '/sign-in/social');
    expect(asked(signedIn)).toEqual([
      {
        method: 'POST',
        path: '/sign-in/social',
        body: {
          provider: 'google',
          callbackURL: back,
          errorCallbackURL: `${login}&add_account=1`,
        },
        credentials: 'include',
      },
    ]);
    expect(asked(signedOut)[0]?.body).toEqual({
      provider: 'google',
      callbackURL: back,
      errorCallbackURL: login,
    });
    expect(assign.mock.calls.map(([to]) => to)).toEqual([
      'https://accounts.google.com/o/oauth2/auth?state=s',
      'https://accounts.google.com/o/oauth2/auth?state=s',
    ]);
  });

  it('is cancelled when the person comes back to the page with Back', async () => {
    const page = pageAt('https://app.example.com/', vi.fn());
    vi.stubGlobal('window', page);
    await run(
      fakeAuthWorker([], null),
      Effect.gen(function* () {
        const accounts = yield* Accounts;
        yield* settled;
        const fiber = yield* Effect.forkChild(
          accounts.signIn({ provider: 'google' }),
          { startImmediately: true },
        );
        yield* Effect.sleep(5);
        const show = (persisted: boolean) =>
          page.dispatchEvent(
            Object.assign(new Event('pageshow'), { persisted }),
          );
        show(false);
        yield* Effect.sleep(5);
        expect(fiber.pollUnsafe()).toBeUndefined();
        show(true);
        const error = yield* Effect.flip(Fiber.join(fiber));
        expect(error._tag).toBe('SignInCancelled');
      }),
    );
  });

  it('asks Google for no Account past the most the Auth Worker holds', async () => {
    const assign = vi.fn();
    vi.stubGlobal('window', pageAt('https://app.example.com/', assign));
    const worker = fakeAuthWorker();
    const exit = await Effect.runPromiseExit(
      Effect.scoped(
        Effect.gen(function* () {
          const accounts = yield* Accounts;
          yield* settled;
          yield* accounts.signIn({ provider: 'google' });
        }),
      ).pipe(
        Effect.provide(
          browser({ url, maxAccounts: 2 }).pipe(
            Layer.provide(Layer.succeed(FetchHttpClient.Fetch, worker.fetch)),
          ),
        ),
      ),
    );
    expect(exit).toMatchObject(
      Exit.fail({ _tag: 'AccountLimitReached', limit: 2 }),
    );
    expect(worker.calls.some(({ path }) => path === '/sign-in/social')).toBe(
      false,
    );
    expect(assign).not.toHaveBeenCalled();
  });

  it('counts the Accounts still signed in with none active toward the most', async () => {
    const assign = vi.fn();
    vi.stubGlobal('window', pageAt('https://app.example.com/', assign));
    const worker = fakeAuthWorker([ada, bob], null);
    const exit = await Effect.runPromiseExit(
      Effect.scoped(
        Effect.gen(function* () {
          const accounts = yield* Accounts;
          yield* settled;
          yield* accounts.signIn({ provider: 'google' });
        }),
      ).pipe(
        Effect.provide(
          browser({ url, maxAccounts: 2 }).pipe(
            Layer.provide(Layer.succeed(FetchHttpClient.Fetch, worker.fetch)),
          ),
        ),
      ),
    );
    expect(exit).toMatchObject(
      Exit.fail({ _tag: 'AccountLimitReached', limit: 2 }),
    );
    expect(assign).not.toHaveBeenCalled();
  });

  it('reads the Accounts the cache remembers, and none from a cache that has none', async () => {
    const cache = Memory.bind(browserAccountsTable).layer;
    const read = Effect.runPromise(
      rememberedAccounts.pipe(Effect.provide(cache)),
    );
    expect(await read).toEqual([]);
    await run(fakeAuthWorker(), settled, cache);
    expect(
      await Effect.runPromise(rememberedAccounts.pipe(Effect.provide(cache))),
    ).toEqual([
      { id: 'ada', email: 'ada@x.com', name: 'Ada', image: null },
      { id: 'bob', email: 'bob@x.com', name: 'Bob', image: 'b.png' },
    ]);
  });

  it('refuses options without a url', () => {
    expect(() => browser({} as never)).toThrow(/url/);
    expect(() => browser({ url: ' ' })).toThrow(/url/);
  });

  it('checks again when the tab becomes visible', async () => {
    const document = Object.assign(new EventTarget(), {
      visibilityState: 'hidden',
    });
    vi.stubGlobal('document', document);
    const worker = fakeAuthWorker();
    const state = await run(
      worker,
      Effect.gen(function* () {
        const accounts = yield* Accounts;
        yield* settled;
        worker.cookie.active = 'ada';
        document.visibilityState = 'visible';
        document.dispatchEvent(new Event('visibilitychange'));
        return yield* until(
          accounts,
          (state) => state._tag === 'SignedIn' && state.active.id === 'ada',
        );
      }),
    );
    expect(state._tag).toBe('Some');
    expect(worker.reads()).toBe(2);
  });

  it('tells other tabs of a switch at once', async () => {
    const worker = fakeAuthWorker();
    const other = await Effect.runPromise(
      Effect.scoped(
        Effect.gen(function* () {
          const ctx = yield* Layer.build(layerOf(worker));
          const tab = yield* Layer.build(layerOf(worker));
          const here = ctx.mapUnsafe.get(Accounts.key) as Accounts['Service'];
          const there = tab.mapUnsafe.get(Accounts.key) as Accounts['Service'];
          yield* Effect.provideService(settled, Accounts, here);
          yield* Effect.provideService(settled, Accounts, there);
          const reads = worker.reads();
          yield* here.switchTo('ada');
          const seen = yield* until(
            there,
            (state) => state._tag === 'SignedIn' && state.active.id === 'ada',
          );
          expect(worker.reads()).toBe(reads + 1);
          return seen;
        }),
      ),
    );
    expect(other._tag).toBe('Some');
  });
});

describe('browser with a sign-in sheet', () => {
  const scheme = 'app.example.notes';
  const sheetOf = (
    ends: Effect.Effect<string, 'Cancelled' | 'Failed'>,
    available = true,
  ) => {
    const opened: string[] = [];
    const sheet: SignInSheet = {
      scheme,
      available: Effect.succeed(available),
      open: (to, asked) => {
        opened.push(to);
        expect(asked).toBe(scheme);
        return ends;
      },
    };
    return { sheet, opened };
  };
  const signedInAs = Effect.succeed(`${scheme}://signed-in?code=c0de`);

  const runWith = <A, E>(
    worker: Pick<Worker, 'fetch'>,
    sheet: SignInSheet,
    effect: Effect.Effect<A, E, Accounts | Scope.Scope>,
    maxAccounts?: number,
  ) =>
    Effect.runPromiseExit(
      Effect.scoped(effect).pipe(
        Effect.provide(
          browser({ url, sheet, ...(maxAccounts ? { maxAccounts } : {}) }).pipe(
            Layer.provide(Layer.succeed(FetchHttpClient.Fetch, worker.fetch)),
          ),
        ),
      ),
    );

  const signIn = (options?: { readonly provider: 'google' }) =>
    Effect.gen(function* () {
      const accounts = yield* Accounts;
      yield* settled;
      yield* accounts.signIn(options);
      return yield* accounts.current;
    });

  it('signs in through the sheet and completes in place, with a PKCE-bound code', async () => {
    const assign = vi.fn();
    vi.stubGlobal('window', pageAt('https://x/', assign));
    const worker = fakeAuthWorker();
    const { sheet, opened } = sheetOf(signedInAs);

    const exit = await runWith(worker, sheet, signIn());
    expect(exit).toEqual(
      Exit.succeed(
        AccountsState.SignedIn({ active: carol, accounts: [ada, bob, carol] }),
      ),
    );
    expect(assign).not.toHaveBeenCalled();

    const start = new URL(opened[0]!);
    expect(start.origin + start.pathname).toBe(`${url}/api/auth/native/start`);
    expect(start.searchParams.get('scheme')).toBe(scheme);
    expect(start.searchParams.has('provider')).toBe(false);
    const redeemed = worker.calls.find(
      ({ path }) => path === '/native/redeem',
    )!;
    expect(redeemed.credentials).toBe('include');
    const { code, verifier } = redeemed.body as {
      code: string;
      verifier: string;
    };
    expect(code).toBe('c0de');
    const digest = await crypto.subtle.digest(
      'SHA-256',
      new TextEncoder().encode(verifier),
    );
    expect(Buffer.from(digest).toString('base64url')).toBe(
      start.searchParams.get('challenge'),
    );
  });

  it('asks the sheet for Google straight away with a provider', async () => {
    const { sheet, opened } = sheetOf(signedInAs);
    await runWith(fakeAuthWorker(), sheet, signIn({ provider: 'google' }));
    expect(new URL(opened[0]!).searchParams.get('provider')).toBe('google');
  });

  it('fails SignInCancelled when the sheet is closed, leaving the state as it was', async () => {
    const worker = fakeAuthWorker();
    const { sheet } = sheetOf(Effect.fail('Cancelled'));
    const exit = await runWith(
      worker,
      sheet,
      Effect.gen(function* () {
        const accounts = yield* Accounts;
        const before = yield* settled;
        const failed = yield* Effect.flip(accounts.signIn());
        return [failed, before, yield* accounts.current] as const;
      }),
    );
    if (exit._tag !== 'Success') throw new Error('expected the run to end');
    const [failed, before, after] = exit.value;
    expect(failed._tag).toBe('SignInCancelled');
    expect(after).toEqual(before);
    expect(worker.calls.some(({ path }) => path === '/native/redeem')).toBe(
      false,
    );
  });

  it('opens no sheet past the most the Auth Worker holds', async () => {
    const { sheet, opened } = sheetOf(signedInAs);
    const exit = await runWith(fakeAuthWorker(), sheet, signIn(), 2);
    expect(exit).toMatchObject(
      Exit.fail({ _tag: 'AccountLimitReached', limit: 2 }),
    );
    expect(opened).toEqual([]);
  });

  it('leaves the page as before when no sheet is available here', async () => {
    const assign = vi.fn();
    vi.stubGlobal('window', pageAt('https://app.example.com/', assign));
    const { sheet, opened } = sheetOf(signedInAs, false);
    const worker = fakeAuthWorker();
    await runWith(
      worker,
      sheet,
      Effect.gen(function* () {
        const accounts = yield* Accounts;
        yield* settled;
        const fiber = yield* Effect.forkChild(accounts.signIn(), {
          startImmediately: true,
        });
        yield* Effect.sleep(1);
        expect(fiber.pollUnsafe()).toBeUndefined();
        yield* Fiber.interrupt(fiber);
      }),
    );
    expect(opened).toEqual([]);
    expect(assign.mock.calls[0]?.[0]).toMatch(`${url}/login?`);
  });
});

describe('browser signing', () => {
  const WhoAmI = rpcMiddleware.with()(
    Rpc.make('WhoAmI', { success: Schema.String }),
  );
  const Api = RpcGroup.make(WhoAmI);
  const Handlers = Api.toLayer({
    WhoAmI: () => Effect.map(User, ({ user }) => user.id),
  });

  const server = (worker: Worker, seen: Array<string | undefined>) =>
    rpcMiddleware.layer(({ headers }) =>
      Effect.gen(function* () {
        const expected = headers[EXPECT_USER];
        seen.push(expected);
        if (expected !== worker.cookie.active) {
          return yield* new AccountChanged({ reason: 'Switched' });
        }
        return { user: { id: expected } } as unknown as Principal;
      }),
    );

  const call = (worker: Worker, seen: Array<string | undefined>) =>
    Effect.gen(function* () {
      const client = yield* RpcClient.make(Api);
      return yield* Effect.result(client.WhoAmI());
    }).pipe(
      Effect.scoped,
      Effect.provide(
        inProcessClient(Api, Layer.mergeAll(Handlers, server(worker, seen))),
      ),
    );

  it('names the Active Account on every call, waiting for the first check', async () => {
    const worker = fakeAuthWorker();
    const seen: Array<string | undefined> = [];
    const result = await run(worker, call(worker, seen));
    expect(result).toMatchObject({ success: 'bob' });
    expect(seen).toEqual(['bob']);
  });

  it('fails AccountChanged when another tab switched, and checks again by itself', async () => {
    const worker = fakeAuthWorker();
    const seen: Array<string | undefined> = [];
    const [refused, state, next] = await run(
      worker,
      Effect.gen(function* () {
        yield* settled;
        worker.cookie.active = 'ada';
        const refused = yield* call(worker, seen);
        const state = yield* (yield* Accounts).current;
        return [refused, state, yield* call(worker, seen)] as const;
      }),
    );
    expect(refused).toMatchObject({ failure: { _tag: 'AccountChanged' } });
    expect(state).toEqual(
      AccountsState.SignedIn({ active: ada, accounts: [ada, bob] }),
    );
    expect(worker.reads()).toBe(2);
    expect(next).toMatchObject({ success: 'ada' });
    expect(seen).toEqual(['bob', 'ada']);
  });

  it('sends the cookie over http with no fetch options from the app', async () => {
    const worker = fakeAuthWorker();
    const answer = httpServer(
      Api,
      Layer.mergeAll(Handlers, server(worker, [])),
    );
    const sent: Array<RequestCredentials | undefined> = [];
    const app: typeof globalThis.fetch = (input, init) => {
      sent.push(init?.credentials);
      return answer(new Request(input, init));
    };
    const result = await run(
      worker,
      Effect.gen(function* () {
        const client = yield* RpcClient.make(Api);
        return yield* Effect.result(client.WhoAmI());
      }).pipe(
        Effect.scoped,
        Effect.provide(httpClient(Api, { url: 'https://api.test/rpc' })),
        Effect.provideService(FetchHttpClient.Fetch, app),
      ),
    );
    expect(result).toMatchObject({ success: 'bob' });
    expect(sent).toEqual(['include']);
  });

  it('sends nothing while signed out', async () => {
    const worker = fakeAuthWorker([], null);
    const seen: Array<string | undefined> = [];
    const result = await run(worker, call(worker, seen));
    expect(result).toMatchObject({
      failure: { _tag: 'Unauthenticated', reason: 'Not signed in' },
    });
    expect(seen).toEqual([]);
  });
});

describe('browser signing over HttpApi', () => {
  const Me = HttpApiEndpoint.get('me', '/me', { success: Schema.String }).pipe(
    httpMiddleware.with(),
  );
  class Api extends HttpApi.make('api').add(
    HttpApiGroup.make('private').add(Me),
  ) {}
  const Handlers = HttpApiBuilder.group(Api, 'private', (handlers) =>
    handlers.handle('me', () => Effect.map(User, ({ user }) => user.id)),
  );
  const server = (worker: Worker) =>
    httpMiddleware.layer(({ request }) =>
      Effect.gen(function* () {
        const expected = request.headers[EXPECT_USER];
        if (expected !== worker.cookie.active) {
          return yield* new AccountChanged({ reason: 'Switched' });
        }
        return { user: { id: expected } } as unknown as Principal;
      }),
    );
  const call = (worker: Worker) =>
    Effect.gen(function* () {
      const client = yield* HttpApiTest.groups(Api, ['private']);
      return yield* Effect.result(client.private.me());
    }).pipe(
      Effect.provide(Handlers),
      Effect.provide(server(worker)),
      Effect.provide(
        Layer.mergeAll(NodeServices.layer, NodeHttpPlatform.layer, Etag.layer),
      ),
    );

  it('checks again by itself when another tab switched', async () => {
    const worker = fakeAuthWorker();
    const [first, refused, state, next] = await run(
      worker,
      Effect.gen(function* () {
        const first = yield* call(worker);
        worker.cookie.active = 'ada';
        const refused = yield* call(worker);
        const state = yield* (yield* Accounts).current;
        return [first, refused, state, yield* call(worker)] as const;
      }),
    );
    expect(first).toMatchObject({ success: 'bob' });
    expect(refused).toMatchObject({ failure: { _tag: 'AccountChanged' } });
    expect(state).toEqual(
      AccountsState.SignedIn({ active: ada, accounts: [ada, bob] }),
    );
    expect(next).toMatchObject({ success: 'ada' });
  });

  it('sends the cookie with no fetch options from the app', async () => {
    const worker = fakeAuthWorker();
    const sent: Array<{
      credentials: RequestCredentials | undefined;
      expected: string | null;
    }> = [];
    const app: typeof globalThis.fetch = async (input, init) => {
      sent.push({
        credentials: init?.credentials,
        expected: new Headers(init?.headers).get(EXPECT_USER),
      });
      return Response.json('bob');
    };
    const result = await run(
      worker,
      Effect.gen(function* () {
        const client = yield* HttpApiClient.make(Api, {
          baseUrl: 'https://api.test',
        });
        return yield* Effect.result(client.private.me());
      }).pipe(
        Effect.provide(FetchHttpClient.layer),
        Effect.provideService(FetchHttpClient.Fetch, app),
      ),
    );
    expect(result).toMatchObject({ success: 'bob' });
    expect(sent).toEqual([{ credentials: 'include', expected: 'bob' }]);
  });

  it('sends nothing while signed out, failing Unauthenticated', async () => {
    const worker = fakeAuthWorker([], null);
    const sent: Array<RequestCredentials | undefined> = [];
    const app: typeof globalThis.fetch = async (_input, init) => {
      sent.push(init?.credentials);
      return Response.json('someone');
    };
    const result = await run(
      worker,
      Effect.gen(function* () {
        const client = yield* HttpApiClient.make(Api, {
          baseUrl: 'https://api.test',
        });
        return yield* Effect.result(client.private.me());
      }).pipe(
        Effect.provide(FetchHttpClient.layer),
        Effect.provideService(FetchHttpClient.Fetch, app),
      ),
    );
    expect(result).toMatchObject({
      failure: { _tag: 'Unauthenticated', reason: 'Not signed in' },
    });
    expect(sent).toEqual([]);
  });
});
