import { Memory } from '@kestack/std-toolkit/db/memory';
import {
  Context,
  Effect,
  Exit,
  Fiber,
  Layer,
  Option,
  Queue,
  Redacted,
  Schema,
  type Scope,
  Stream,
} from 'effect';
import { FetchHttpClient } from 'effect/http';
import { TestClock } from 'effect/testing';
import { Rpc, RpcClient, RpcGroup, RpcTest } from 'effect/rpc';
import { client as inProcessClient } from '@kestack/rpc-toolkit/rpc/in-process';
import { hostname } from 'node:os';
import { describe, expect, it } from 'vitest';
import {
  bearerToken,
  type Principal,
  rpcMiddleware,
  Unauthenticated,
  User,
} from '../../../guard/index.js';
import { Accounts, AccountsState } from '../../accounts/index.js';
import type { SignInSheet } from '../../accounts/index.js';
import { ANSWER_TIMEOUT } from '../device-login.js';
import { device, deviceAccountsTable, DeviceSignIn } from '../index.js';

const url = 'https://auth.example.com';
const account = (id: string, email: string, name: string) => ({
  id,
  email,
  name,
  image: null,
});
const ada = account('ada', 'ada@example.com', 'Ada');
const bob = account('bob', 'bob@example.com', 'Bob');

const fakeAuthWorker = (answers: string[]) => {
  const live = new Map<string, typeof ada>();
  const calls: string[] = [];
  const agents = new Set<string | null>();
  const bodies: unknown[] = [];
  const credentials: Array<RequestCredentials | undefined> = [];
  let issued = 0;
  const json = (body: unknown, status = 200) => Response.json(body, { status });
  const worker = {
    live,
    calls,
    agents,
    bodies,
    credentials,
    fetch: (async (input, init) => {
      const request = new Request(input, init);
      const path = new URL(request.url).pathname.replace('/api/auth', '');
      const token = request.headers.get('authorization')?.slice(7);
      calls.push(path);
      credentials.push(init?.credentials);
      agents.add(request.headers.get('user-agent'));
      if (request.method === 'POST') bodies.push(await request.json());
      switch (path) {
        case '/device/code':
          return json({
            device_code: 'dc',
            user_code: 'ABCD-EFGH',
            verification_uri: `${url}/device`,
            verification_uri_complete: `${url}/device?user_code=ABCD-EFGH`,
            interval: 0,
          });
        case '/device/token': {
          const answer = answers.shift()!;
          const user = { ada, bob }[answer as 'ada' | 'bob'];
          if (!user) return json({ error: answer }, 400);
          const token = `${answer}-token-${++issued}`;
          live.set(token, user);
          return json({ access_token: token, token_type: 'Bearer' });
        }
        case '/get-session': {
          const user = token ? live.get(token) : undefined;
          return json(
            user
              ? {
                  user: { id: user.id, email: user.email, name: user.name },
                  session: { token },
                }
              : null,
          );
        }
        case '/native/redeem': {
          const answer = answers.shift()!;
          const user = { ada, bob }[answer as 'ada' | 'bob'];
          if (!user)
            return json({ error: 'invalid_code', message: 'Not valid.' }, 400);
          const token = `${answer}-token-${++issued}`;
          live.set(token, user);
          return json({ token });
        }
        case '/sign-out':
          live.delete(token ?? '');
          return json({ success: true });
        default:
          return json({}, 404);
      }
    }) as typeof globalThis.fetch,
  };
  return worker;
};

type Worker = ReturnType<typeof fakeAuthWorker>;

const shown: Array<{ url: string; code: string; open: string }> = [];
const show = (login: { url: string; code: string; open: string }) =>
  Effect.sync(() => void shown.push(login));

type DeviceSignInNow = Stream.Success<DeviceSignIn['Service']['changes']>;

const signedOutUnanswered = (
  accounts: Accounts['Service'],
  asked: Promise<void>,
) =>
  Effect.gen(function* () {
    const signingOut = yield* Effect.forkChild(accounts.signOutAll);
    yield* Effect.promise(() => asked);
    yield* TestClock.adjust(ANSWER_TIMEOUT);
    yield* Fiber.join(signingOut);
    return yield* accounts.current;
  });

const layerOf = (
  worker: Pick<Worker, 'fetch'>,
  options: Partial<Parameters<typeof device>[0]> = {},
) =>
  device({ url, app: 'demo-cli', show, ...options }).pipe(
    Layer.provide(Layer.succeed(FetchHttpClient.Fetch, worker.fetch)),
  );

const run = <A, E>(
  worker: Pick<Worker, 'fetch'>,
  use: (accounts: Accounts['Service']) => Effect.Effect<A, E, Scope.Scope>,
  options?: Partial<Parameters<typeof device>[0]>,
) =>
  Effect.runPromiseExit(
    Effect.scoped(Effect.flatMap(Accounts, use)).pipe(
      Effect.provide(layerOf(worker, options)),
    ),
  );

describe('device', () => {
  it('signs in once the code is approved, and keeps the Account between runs', async () => {
    const storage = Memory.bind(deviceAccountsTable).layer;
    const worker = fakeAuthWorker([
      'authorization_pending',
      'slow_down',
      'ada',
    ]);
    expect(
      await run(
        worker,
        (accounts) =>
          Effect.andThen(
            accounts.signIn({ account: ada.email }),
            accounts.current,
          ),
        { storage },
      ),
    ).toEqual(
      Exit.succeed(AccountsState.SignedIn({ active: ada, accounts: [ada] })),
    );
    expect(
      worker.calls.filter((path) => path === '/device/token'),
    ).toHaveLength(3);
    expect(worker.bodies[0]).toEqual({ client_id: 'demo-cli' });
    expect(shown.at(-1)).toEqual({
      url: `${url}/device?code=ABCD-EFGH&account=ada%40example.com`,
      code: 'ABCD-EFGH',
      open: 'prompt',
    });

    const calls = worker.calls.length;
    expect(
      await run(worker, (accounts) => accounts.current, { storage }),
    ).toEqual(
      Exit.succeed(AccountsState.SignedIn({ active: ada, accounts: [ada] })),
    );
    expect(worker.calls).toHaveLength(calls);
  });

  it('hears of a Sign-in another program on this Device made', async () => {
    const storage = Memory.bind(deviceAccountsTable).layer;
    const worker = fakeAuthWorker(['ada', 'ada']);
    const open = () =>
      Layer.build(device({ url, app: 'demo-cli', storage, show })).pipe(
        Effect.provideService(FetchHttpClient.Fetch, worker.fetch),
      );
    const heard = await Effect.runPromise(
      Effect.scoped(
        Effect.gen(function* () {
          const background = yield* open();
          const terminal = Context.get(yield* open(), Accounts);
          const heard = yield* Queue.unbounded<DeviceSignInNow>();
          yield* Effect.forkChild(
            Stream.runForEach(
              Context.get(background, DeviceSignIn).changes,
              (now) => Queue.offer(heard, now),
            ),
          );
          const first = yield* Queue.take(heard);
          yield* terminal.signIn();
          yield* TestClock.adjust('2 seconds');
          const second = yield* Queue.take(heard);
          yield* terminal.signIn();
          yield* TestClock.adjust('2 seconds');
          return [first, second, yield* Queue.take(heard)];
        }),
      ).pipe(Effect.provide(TestClock.layer())),
    );
    expect(
      heard.map((now) => now && [now.user.id, Redacted.value(now.token)]),
    ).toEqual([null, ['ada', 'ada-token-1'], ['ada', 'ada-token-2']]);
    expect(heard[1]!.id).not.toBe(heard[2]!.id);
  });

  it('opens the way it is told', async () => {
    await run(fakeAuthWorker(['ada']), (accounts) =>
      accounts.signIn({ open: 'auto' }),
    );
    expect(shown.at(-1)).toMatchObject({ open: 'auto' });
    await run(fakeAuthWorker(['ada']), (accounts) => accounts.signIn(), {
      open: 'auto',
    });
    expect(shown.at(-1)).toMatchObject({
      url: `${url}/device?code=ABCD-EFGH`,
      open: 'auto',
    });
  });

  it('names itself to the Auth Worker so the Home Page can list it', async () => {
    const named = fakeAuthWorker(['ada']);
    await run(named, (accounts) => accounts.signIn());
    expect(named.agents).toEqual(new Set([`demo-cli (${hostname()})`]));

    const versioned = fakeAuthWorker(['ada']);
    await run(versioned, (accounts) => accounts.signIn(), { version: '1.2.0' });
    expect(versioned.agents).toEqual(
      new Set([`demo-cli/1.2.0 (${hostname()})`]),
    );
  });

  it('keeps several Accounts, one active, and switches between them', async () => {
    const worker = fakeAuthWorker(['ada', 'bob']);
    const states = await run(worker, (accounts) =>
      Effect.gen(function* () {
        yield* accounts.signIn();
        yield* accounts.signIn();
        const both = yield* accounts.current;
        const during = yield* Effect.forkChild(
          accounts.state.pipe(Stream.drop(1), Stream.runHead),
        );
        yield* Effect.yieldNow;
        yield* accounts.switchTo('ada');
        const switched = yield* accounts.current;
        expect(yield* Fiber.join(during)).toEqual(
          Option.some(
            AccountsState.SignedIn({
              active: bob,
              accounts: [ada, bob],
              switchingTo: ada,
            }),
          ),
        );
        yield* accounts.signOut();
        return [both, switched, yield* accounts.current];
      }),
    );
    expect(states).toEqual(
      Exit.succeed([
        AccountsState.SignedIn({ active: bob, accounts: [ada, bob] }),
        AccountsState.SignedIn({ active: ada, accounts: [ada, bob] }),
        AccountsState.SignedIn({ active: bob, accounts: [bob] }),
      ]),
    );
    expect([...worker.live.values()]).toEqual([bob]);
  });

  it('signs the same User in again with a fresh token, revoking the old one', async () => {
    const worker = fakeAuthWorker(['ada', 'ada']);
    await run(worker, (accounts) =>
      Effect.andThen(accounts.signIn(), accounts.signIn()),
    );
    expect([...worker.live.keys()]).toEqual(['ada-token-2']);
  });

  it('refuses one Account past the limit, revoking its new Sign-in', async () => {
    const worker = fakeAuthWorker(['ada', 'bob']);
    const exit = await run(
      worker,
      (accounts) => Effect.andThen(accounts.signIn(), accounts.signIn()),
      { maxAccounts: 1 },
    );
    expect(exit).toMatchObject(
      Exit.fail({ _tag: 'AccountLimitReached', limit: 1 }),
    );
    expect([...worker.live.values()]).toEqual([ada]);
  });

  it('revokes a new Sign-in when signing in is stopped before it is kept', async () => {
    const worker = fakeAuthWorker(['ada']);
    let asked = () => {};
    const asking = new Promise<void>((done) => (asked = done));
    const fetch = ((input, init) => {
      if (new Request(input, init).url.endsWith('/get-session')) {
        asked();
        return new Promise<Response>(() => {});
      }
      return worker.fetch(input, init);
    }) as typeof globalThis.fetch;
    const result = await run({ fetch }, (accounts) =>
      Effect.gen(function* () {
        const signingIn = yield* Effect.forkChild(accounts.signIn());
        yield* Effect.promise(() => asking);
        yield* Fiber.interrupt(signingIn);
        return yield* accounts.current;
      }),
    );
    expect(result).toMatchObject(
      Exit.succeed(AccountsState.SignedOut({ accounts: [] })),
    );
    expect([...worker.live.keys()]).toEqual([]);
  });

  it('distinguishes unavailable, unreachable, rejected, and invalid responses', async () => {
    const signIn = (accounts: Accounts['Service']) => accounts.signIn();
    expect(
      await run(
        { fetch: async () => new Response('Bad gateway', { status: 502 }) },
        signIn,
      ),
    ).toMatchObject(
      Exit.fail({
        _tag: 'AuthWorkerUnavailable',
        kind: 'server-error',
        status: 502,
      }),
    );

    expect(
      await run(
        {
          fetch: async () => {
            throw new TypeError('fetch failed');
          },
        },
        signIn,
      ),
    ).toMatchObject(
      Exit.fail({ _tag: 'AuthWorkerUnavailable', kind: 'unreachable' }),
    );

    expect(
      await run(
        { fetch: async () => new Response('Bad request', { status: 400 }) },
        signIn,
      ),
    ).toMatchObject(Exit.fail({ _tag: 'AuthWorkerRejected', status: 400 }));

    const invalid = fakeAuthWorker(['ada']);
    const fetch = invalid.fetch;
    expect(
      await run(
        {
          fetch: async (input, init) =>
            new URL(new Request(input, init).url).pathname.endsWith(
              '/get-session',
            )
              ? new Response('not json')
              : fetch(input, init),
        },
        signIn,
      ),
    ).toMatchObject(
      Exit.fail({ _tag: 'AuthWorkerUnavailable', kind: 'unreadable' }),
    );
  });

  it('reports the Auth Worker going down while the device is polling', async () => {
    const worker = fakeAuthWorker(['authorization_pending']);
    let polls = 0;
    const exit = await run(
      {
        fetch: async (input, init) =>
          new URL(new Request(input, init).url).pathname.endsWith(
            '/device/token',
          ) && ++polls > 1
            ? new Response('Service unavailable', { status: 503 })
            : worker.fetch(input, init),
      },
      (accounts) => accounts.signIn(),
    );
    expect(exit).toMatchObject(
      Exit.fail({
        _tag: 'AuthWorkerUnavailable',
        kind: 'server-error',
        status: 503,
      }),
    );
  });

  it('fails sign-in when the code is denied or expires', async () => {
    expect(
      await run(fakeAuthWorker(['access_denied']), (accounts) =>
        accounts.signIn(),
      ),
    ).toMatchObject(Exit.fail({ _tag: 'DeviceLoginFailed', reason: 'denied' }));
    expect(
      await run(fakeAuthWorker(['expired_token']), (accounts) =>
        accounts.signIn(),
      ),
    ).toMatchObject(
      Exit.fail({ _tag: 'DeviceLoginFailed', reason: 'expired' }),
    );
  });

  it('drops an Account whose Sign-in died when it checks', async () => {
    const worker = fakeAuthWorker(['ada', 'bob']);
    const state = await run(worker, (accounts) =>
      Effect.gen(function* () {
        yield* accounts.signIn();
        yield* accounts.signIn();
        worker.live.delete('bob-token-2');
        return yield* accounts.check;
      }),
    );
    expect(state).toEqual(
      Exit.succeed(AccountsState.SignedIn({ active: ada, accounts: [ada] })),
    );
  });

  it('keeps an Account signed in while a check was asking', async () => {
    const worker = fakeAuthWorker(['ada', 'bob']);
    let release!: () => void;
    const answer = new Promise<void>((resolve) => (release = resolve));
    let asked!: () => void;
    const asking = new Promise<void>((resolve) => (asked = resolve));
    let hold = false;
    const fetch: typeof globalThis.fetch = async (input, init) => {
      const path = new URL(new Request(input, init).url).pathname;
      if (hold && path.endsWith('/get-session')) {
        hold = false;
        asked();
        await answer;
      }
      return worker.fetch(input, init);
    };
    const storage = Memory.bind(deviceAccountsTable).layer;
    const state = await run(
      { fetch },
      (accounts) =>
        Effect.gen(function* () {
          yield* accounts.signIn();
          hold = true;
          const checking = yield* Effect.forkChild(accounts.check);
          yield* Effect.promise(() => asking);
          yield* Effect.forkChild(accounts.signIn());
          yield* Effect.promise(() => new Promise((r) => setTimeout(r, 20)));
          release();
          yield* Fiber.join(checking);
          return yield* accounts.current;
        }),
      { storage },
    );
    expect(state).toEqual(
      Exit.succeed(
        AccountsState.SignedIn({ active: bob, accounts: [ada, bob] }),
      ),
    );
    expect(
      await run(worker, (accounts) => accounts.current, { storage }),
    ).toEqual(
      Exit.succeed(
        AccountsState.SignedIn({ active: bob, accounts: [ada, bob] }),
      ),
    );
  });

  it('signs out of every Account at the Auth Worker', async () => {
    const worker = fakeAuthWorker(['ada', 'bob']);
    const state = await run(worker, (accounts) =>
      Effect.gen(function* () {
        yield* accounts.signIn();
        yield* accounts.signIn();
        yield* accounts.signOutAll;
        return yield* accounts.current;
      }),
    );
    expect(state).toEqual(
      Exit.succeed(AccountsState.SignedOut({ accounts: [] })),
    );
    expect(worker.live.size).toBe(0);
  });

  it('signs out here when the Auth Worker does not answer the sign-out in time', async () => {
    const worker = fakeAuthWorker(['ada']);
    const { promise: asked, resolve: ask } = Promise.withResolvers<void>();
    const stalled = {
      fetch: ((input, init) => {
        if (!new Request(input, init).url.endsWith('/sign-out'))
          return worker.fetch(input, init);
        ask();
        return new Promise<Response>(() => {});
      }) as typeof globalThis.fetch,
    };
    const state = await run(stalled, (accounts) =>
      Effect.gen(function* () {
        yield* accounts.signIn();
        return yield* signedOutUnanswered(accounts, asked);
      }).pipe(Effect.provide(TestClock.layer())),
    );
    expect(state).toEqual(
      Exit.succeed(AccountsState.SignedOut({ accounts: [] })),
    );
  });
});

describe('device signing', () => {
  const WhoAmI = rpcMiddleware.with()(
    Rpc.make('WhoAmI', { success: Schema.String }),
  );
  const Api = RpcGroup.make(WhoAmI);
  const Handlers = Api.toLayer({
    WhoAmI: () => Effect.map(User, ({ user }) => user.email),
  });

  const server = (worker: Worker) =>
    rpcMiddleware.layer(({ headers }) => {
      const token = bearerToken({ get: (name) => headers[name] ?? null });
      const user = token ? worker.live.get(token) : undefined;
      return user
        ? Effect.succeed({ user } as unknown as Principal)
        : Effect.fail(new Unauthenticated({ reason: 'Unknown token' }));
    });

  const call = (worker: Worker) =>
    Effect.gen(function* () {
      const client = yield* RpcTest.makeClient(Api);
      return yield* Effect.result(client.WhoAmI());
    }).pipe(Effect.provide(Handlers), Effect.provide(server(worker)));

  it('signs every call as the Active Account, following a switch', async () => {
    const worker = fakeAuthWorker(['ada', 'bob']);
    const results = await run(worker, (accounts) =>
      Effect.gen(function* () {
        const before = yield* call(worker);
        yield* accounts.signIn();
        yield* accounts.signIn();
        const asBob = yield* call(worker);
        yield* accounts.switchTo('ada');
        return [before, asBob, yield* call(worker)];
      }),
    );
    expect(results).toMatchObject(
      Exit.succeed([
        { failure: { _tag: 'Unauthenticated', reason: 'Not signed in' } },
        { success: bob.email },
        { success: ada.email },
      ]),
    );
  });

  const refusing = rpcMiddleware.layer(() =>
    Effect.fail(new Unauthenticated({ reason: 'Refused' })),
  );

  const refused = Effect.gen(function* () {
    const client = yield* RpcClient.make(Api);
    return yield* Effect.result(client.WhoAmI());
  }).pipe(
    Effect.scoped,
    Effect.provide(inProcessClient(Api, Layer.mergeAll(Handlers, refusing))),
  );

  const twoWorkers = () => {
    const a = fakeAuthWorker(['ada']);
    const b = fakeAuthWorker(['ada']);
    const stalled = new Set<string>();
    const fetch = ((input, init) => {
      const { origin } = new URL(new Request(input, init).url);
      if (stalled.has(origin)) return new Promise<Response>(() => {});
      return (origin === 'https://b.example.com' ? b : a).fetch(input, init);
    }) as typeof globalThis.fetch;
    return { a, b, stalled, fetch };
  };

  it('hands a refused call its refusal at once, checking with the Auth Worker after', async () => {
    const workers = twoWorkers();
    const result = await run(workers, (accounts) =>
      Effect.gen(function* () {
        yield* accounts.signIn();
        workers.stalled.add(new URL(url).origin);
        const started = Date.now();
        const answer = yield* refused;
        return { answer, took: Date.now() - started };
      }),
    );
    expect(result).toMatchObject(
      Exit.succeed({
        answer: { failure: { _tag: 'Unauthenticated', reason: 'Refused' } },
      }),
    );
    if (Exit.isSuccess(result)) expect(result.value.took).toBeLessThan(1_000);
  }, 15_000);

  it('drops a sign-in begun at an Auth Worker it has since moved from', async () => {
    const workers = twoWorkers();
    const b = fakeAuthWorker(['bob']);
    let release = () => {};
    const released = new Promise<void>((done) => (release = done));
    const fetch = ((input, init) => {
      const request = new Request(input, init);
      const { origin, pathname } = new URL(request.url);
      if (origin === 'https://b.example.com') return b.fetch(input, init);
      return pathname.endsWith('/device/token')
        ? released.then(() => workers.a.fetch(input, init))
        : workers.a.fetch(input, init);
    }) as typeof globalThis.fetch;
    let at = url;
    const result = await run(
      { fetch },
      (accounts) =>
        Effect.gen(function* () {
          const first = yield* Effect.forkChild(accounts.signIn());
          yield* Effect.sleep('100 millis');
          at = 'https://b.example.com';
          yield* accounts.signIn();
          release();
          const dropped = yield* Fiber.await(first);
          return { dropped, after: yield* accounts.current };
        }),
      { url: Effect.sync(() => at) },
    );
    expect(result).toMatchObject(
      Exit.succeed({
        dropped: { _tag: 'Failure' },
        after: AccountsState.SignedIn({ active: bob, accounts: [bob] }),
      }),
    );
  }, 15_000);

  it('signs out here in time even when where the Auth Worker is never comes', async () => {
    let lost = false;
    const { promise: asked, resolve: ask } = Promise.withResolvers<void>();
    const state = await run(
      fakeAuthWorker(['ada']),
      (accounts) =>
        Effect.gen(function* () {
          yield* accounts.signIn();
          lost = true;
          return yield* signedOutUnanswered(accounts, asked);
        }).pipe(Effect.provide(TestClock.layer())),
      {
        url: Effect.suspend(() => {
          if (!lost) return Effect.succeed(url);
          ask();
          return Effect.never;
        }),
      },
    );
    expect(state).toEqual(
      Exit.succeed(AccountsState.SignedOut({ accounts: [] })),
    );
  });

  it('follows an Auth Worker that moves: a refused call is checked at the new one', async () => {
    const workers = twoWorkers();
    let at = url;
    const result = await run(
      workers,
      (accounts) =>
        Effect.gen(function* () {
          yield* accounts.signIn();
          at = 'https://b.example.com';
          workers.stalled.add(new URL(url).origin);
          const before = workers.b.calls.length;
          const answer = yield* refused;
          yield* Effect.sleep('20 millis').pipe(
            Effect.repeat({
              until: () => workers.b.calls.length > before,
              times: 100,
            }),
          );
          return { answer, asked: workers.b.calls.slice(before) };
        }),
      { url: Effect.sync(() => at) },
    );
    expect(result).toMatchObject(
      Exit.succeed({
        answer: { failure: { _tag: 'Unauthenticated' } },
        asked: ['/get-session'],
      }),
    );
  }, 15_000);
});

describe('device with a sign-in sheet', () => {
  const scheme = 'app.example.connect';
  const sheetOf = (
    ends: Effect.Effect<string, 'Cancelled' | 'Failed'> = Effect.succeed(
      `${scheme}://signed-in?code=c0de`,
    ),
    available = true,
  ) => {
    const opened: string[] = [];
    const sheet: SignInSheet = {
      scheme,
      available: Effect.succeed(available),
      open: (to) => {
        opened.push(to);
        return ends;
      },
    };
    return { sheet, opened };
  };

  it('signs in through the sheet, keeping its own token, and completes in place', async () => {
    const worker = fakeAuthWorker(['ada']);
    const { sheet, opened } = sheetOf();
    const storage = Memory.bind(deviceAccountsTable).layer;
    const before = shown.length;
    expect(
      await run(
        worker,
        (accounts) => Effect.andThen(accounts.signIn(), accounts.current),
        { sheet, storage, app: 'connect', version: '1.4.0' },
      ),
    ).toEqual(
      Exit.succeed(AccountsState.SignedIn({ active: ada, accounts: [ada] })),
    );
    expect(shown).toHaveLength(before);
    expect(worker.calls).not.toContain('/device/code');

    const start = new URL(opened[0]!);
    expect(start.origin + start.pathname).toBe(`${url}/api/auth/native/start`);
    expect(start.searchParams.get('scheme')).toBe(scheme);
    const { code, verifier, as, name } = worker.bodies[0] as Record<
      string,
      string
    >;
    expect({ code, as }).toEqual({ code: 'c0de', as: 'device' });
    expect(name).toBe(`connect/1.4.0 (${hostname()})`);
    const digest = await crypto.subtle.digest(
      'SHA-256',
      new TextEncoder().encode(verifier),
    );
    expect(Buffer.from(digest).toString('base64url')).toBe(
      start.searchParams.get('challenge'),
    );
    expect(worker.credentials).not.toContain('include');
    expect(worker.agents).toEqual(new Set([null]));
  });

  it('signs every call with the token the sheet gave', async () => {
    const worker = fakeAuthWorker(['ada']);
    const { sheet } = sheetOf();
    const storage = Memory.bind(deviceAccountsTable).layer;
    await run(worker, (accounts) => accounts.signIn(), { sheet, storage });
    await run(worker, (accounts) => accounts.check, { sheet, storage });
    expect(worker.calls.at(-1)).toBe('/get-session');
    expect([...worker.live.keys()]).toEqual(['ada-token-1']);
  });

  it('asks the sheet for Google straight away with a provider', async () => {
    const { sheet, opened } = sheetOf();
    await run(
      fakeAuthWorker(['ada']),
      (accounts) => accounts.signIn({ provider: 'google' }),
      { sheet },
    );
    expect(new URL(opened[0]!).searchParams.get('provider')).toBe('google');
  });

  it('fails SignInCancelled when the sheet is closed, signing nobody in', async () => {
    const worker = fakeAuthWorker(['ada']);
    const { sheet } = sheetOf(Effect.fail('Cancelled'));
    const exit = await run(
      worker,
      (accounts) =>
        Effect.flip(accounts.signIn()).pipe(
          Effect.flatMap((failed) =>
            Effect.map(accounts.current, (state) => [failed, state] as const),
          ),
        ),
      { sheet },
    );
    if (exit._tag !== 'Success') throw new Error('expected the run to end');
    const [failed, state] = exit.value;
    expect(failed._tag).toBe('SignInCancelled');
    expect(state._tag).toBe('SignedOut');
    expect(worker.calls).not.toContain('/native/redeem');
  });

  it('fails when the Auth Worker refuses the code', async () => {
    const exit = await run(
      fakeAuthWorker(['nobody']),
      (accounts) => accounts.signIn(),
      { sheet: sheetOf().sheet },
    );
    expect(exit).toMatchObject(
      Exit.fail({ _tag: 'AuthWorkerRejected', status: 400 }),
    );
  });

  it('uses a Device Login where no sheet is available', async () => {
    const worker = fakeAuthWorker(['ada']);
    const { sheet, opened } = sheetOf(undefined, false);
    await run(worker, (accounts) => accounts.signIn(), { sheet });
    expect(opened).toEqual([]);
    expect(worker.calls).toContain('/device/code');
  });
});
