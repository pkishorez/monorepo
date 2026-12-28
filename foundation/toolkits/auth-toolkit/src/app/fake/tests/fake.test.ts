import { Effect, Exit, Fiber, Layer, Schema, type Scope, Stream } from 'effect';
import { FetchHttpClient } from 'effect/http';
import {
  HttpApi,
  HttpApiBuilder,
  HttpApiClient,
  HttpApiEndpoint,
  HttpApiGroup,
} from 'effect/http-api';
import { Rpc, RpcClient, RpcGroup } from 'effect/rpc';
import { client as httpClient } from '@kestack/rpc-toolkit/rpc/http';
import { describe, expect, it } from 'vitest';
import { Authz } from '../../authz/index.js';
import { Accounts, AccountsState } from '../../client/accounts/index.js';
import { FakeWorld } from '@kestack/kabuki/fake';
import {
  fakeAccounts,
  fakeDeviceSigning,
  fakeGuard,
  fakeSignIn,
  fakeSigning,
  signIn,
} from '../index.js';
import { serve as serveHttpApi } from '../../server/http-api/index.js';
import { serve } from '../../server/rpc/http/index.js';
import { fakeToken } from '../token.js';

const URL = 'https://api.example.com';

const callers = {
  websites: 'none',
  apps: ['laptop-app'],
  thirdParties: 'none',
} as const;

const reach = (answer: (request: Request) => Promise<Response>) =>
  Layer.succeed(FetchHttpClient.Fetch, ((
    url: string | globalThis.URL,
    init?: RequestInit,
  ) => answer(new Request(url, init))) as typeof fetch);

const rpcTo = <Rpcs extends Rpc.Any>(
  group: RpcGroup.RpcGroup<Rpcs>,
  answer: (request: Request) => Promise<Response>,
) => httpClient(group, { url: URL }).pipe(Layer.provideMerge(reach(answer)));

const queue = (...choices: Array<{ email: string; name?: string } | null>) =>
  Effect.sync(() => choices.shift() ?? null);

const run = <A, E>(
  effect: Effect.Effect<A, E, Accounts | Scope.Scope>,
  layer: Layer.Layer<Accounts> = fakeAccounts({ choose: queue() }),
) => Effect.runPromise(Effect.scoped(effect).pipe(Effect.provide(layer)));

const listed = Effect.flatMap(Accounts, ({ current }) =>
  Effect.map(current, (state) =>
    state._tag === 'SignedIn'
      ? state.accounts.map(({ email, name }) => [
          email,
          name,
          email === state.active.email,
        ])
      : [],
  ),
);

describe('fakeAccounts', () => {
  it('signs in whoever was chosen and makes them the Active Account', async () => {
    expect(
      await run(
        Effect.gen(function* () {
          const accounts = yield* Accounts;
          yield* accounts.signIn();
          yield* accounts.signIn();
          return yield* listed;
        }),
        fakeAccounts({
          choose: queue(
            { email: 'Ada@Kestack.Test' },
            { email: 'bob@kestack.test', name: 'Bob' },
          ),
        }),
      ),
    ).toEqual([
      ['ada@kestack.test', 'ada', false],
      ['bob@kestack.test', 'Bob', true],
    ]);
  });

  it('signs nobody in when nobody was chosen', async () => {
    const state = await run(
      Effect.gen(function* () {
        const accounts = yield* Accounts;
        yield* accounts.signIn();
        return yield* accounts.current;
      }),
      fakeAccounts({ choose: queue(null) }),
    );
    expect(state).toEqual(AccountsState.SignedOut({ accounts: [] }));
  });

  it('signing in an account again only makes it active', async () => {
    expect(
      await run(
        Effect.gen(function* () {
          const accounts = yield* Accounts;
          yield* accounts.signIn();
          yield* accounts.signIn();
          yield* accounts.signIn();
          return yield* listed;
        }),
        fakeAccounts({
          choose: queue(
            { email: 'ada@kestack.test' },
            { email: 'bob@kestack.test' },
            { email: 'ada@kestack.test' },
          ),
        }),
      ),
    ).toEqual([
      ['bob@kestack.test', 'bob', false],
      ['ada@kestack.test', 'ada', true],
    ]);
  });

  it('switches, and signing out the Active Account makes another active', async () => {
    const [switched, signedOut, none] = await run(
      Effect.gen(function* () {
        const accounts = yield* Accounts;
        yield* accounts.signIn();
        yield* accounts.signIn();
        const state = yield* accounts.current;
        const ada =
          state._tag === 'SignedIn' ? state.accounts[0]!.id : 'missing';
        const during = yield* Effect.forkChild(
          accounts.state.pipe(Stream.drop(1), Stream.runHead),
        );
        yield* Effect.yieldNow;
        yield* accounts.switchTo(ada);
        const shown = yield* Fiber.join(during);
        expect(
          shown._tag === 'Some' && shown.value._tag === 'SignedIn'
            ? shown.value.switchingTo?.email
            : null,
        ).toBe('ada@kestack.test');
        const switched = yield* listed;
        yield* accounts.signOut(ada);
        const signedOut = yield* listed;
        yield* accounts.signOutAll;
        return [switched, signedOut, yield* listed] as const;
      }),
      fakeAccounts({
        choose: queue(
          { email: 'ada@kestack.test' },
          { email: 'bob@kestack.test' },
        ),
      }),
    );
    expect(switched).toEqual([
      ['ada@kestack.test', 'ada', true],
      ['bob@kestack.test', 'bob', false],
    ]);
    expect(signedOut).toEqual([['bob@kestack.test', 'bob', true]]);
    expect(none).toEqual([]);
  });

  it('keeps the formats devices hold', async () => {
    const state = await run(
      Effect.gen(function* () {
        yield* (yield* Accounts).signIn();
        return yield* (yield* Accounts).current;
      }),
      fakeAccounts({ choose: queue({ email: 'ada@kestack.test' }) }),
    );
    const ada = state._tag === 'SignedIn' ? state.active : null;
    expect(ada?.id).toBe('local_YWRhQGtlc3RhY2sudGVzdA');
    const token = fakeToken.make({
      id: ada!.id,
      email: 'ada@kestack.test',
      name: 'ada',
    });
    expect(token).toBe(
      `local.${btoa(JSON.stringify({ id: 'local_YWRhQGtlc3RhY2sudGVzdA', email: 'ada@kestack.test', name: 'ada' })).replace(/=+$/, '')}`,
    );
    expect(fakeToken.read(token)).toEqual({
      id: 'local_YWRhQGtlc3RhY2sudGVzdA',
      email: 'ada@kestack.test',
      name: 'ada',
    });
    expect(fakeToken.read('real-session-token')).toBeNull();
  });

  it('signs in on the same page, whatever a sign-in says it comes back to', async () => {
    const listedAfter = await run(
      Effect.gen(function* () {
        const accounts = yield* Accounts;
        yield* accounts.signIn({ returnTo: 'https://app.example.com/a/ada' });
        return yield* listed;
      }),
      fakeAccounts({ choose: queue({ email: 'ada@kestack.test' }) }),
    );
    expect(listedAfter).toEqual([['ada@kestack.test', 'ada', true]]);
  });

  it('refuses an email outside kestack.test, signing nobody in', async () => {
    const [exit, state] = await run(
      Effect.gen(function* () {
        const accounts = yield* Accounts;
        const exit = yield* Effect.exit(accounts.signIn());
        return [exit, yield* accounts.check] as const;
      }),
      fakeAccounts({ choose: queue({ email: 'ada@example.com' }) }),
    );
    expect(Exit.isSuccess(exit)).toBe(true);
    expect(state).toEqual(AccountsState.SignedOut({ accounts: [] }));
  });
});

describe('fakeGuard', () => {
  const WhoAmI = Rpc.make('WhoAmI', { success: Schema.String }).pipe(
    Authz.required,
  );
  const Api = RpcGroup.make(WhoAmI);
  const Handlers = Api.toLayer({
    WhoAmI: () => Effect.map(Authz.User, ({ user }) => user.email),
  });
  const toApi = rpcTo(Api, serve(fakeGuard({ callers }), Api, Handlers));
  const call = Effect.gen(function* () {
    const client = yield* RpcClient.make(Api);
    return yield* Effect.result(client.WhoAmI());
  }).pipe(Effect.scoped, Effect.provide(toApi));

  it('reads the User each fake-signed RPC call names', async () => {
    const [before, ada, tess] = await run(
      Effect.gen(function* () {
        const accounts = yield* Accounts;
        const before = yield* call;
        yield* accounts.signIn();
        const ada = yield* call;
        yield* accounts.signIn();
        return [before, ada, yield* call] as const;
      }),
      fakeAccounts({
        choose: queue(
          { email: 'ada@kestack.test' },
          { email: 'tess@kestack.test' },
        ),
      }),
    );
    expect(before).toMatchObject({
      failure: { _tag: 'Unauthenticated', reason: 'Not signed in' },
    });
    expect(ada).toMatchObject({ success: 'ada@kestack.test' });
    expect(tess).toMatchObject({ success: 'tess@kestack.test' });
  });

  it('lets the fake browser call an API only websites may call', async () => {
    const website = rpcTo(
      Api,
      serve(
        fakeGuard({ callers: { ...callers, websites: [URL], apps: 'none' } }),
        Api,
        Handlers,
      ),
    );
    const result = await run(
      Effect.gen(function* () {
        yield* (yield* Accounts).signIn();
        const client = yield* RpcClient.make(Api);
        return yield* client.WhoAmI();
      }).pipe(Effect.scoped, Effect.provide(website)),
      fakeAccounts({ choose: queue({ email: 'ada@kestack.test' }) }),
    );
    expect(result).toBe('ada@kestack.test');
  });

  const callWith = (user: { id: string; email: string; name: string }) =>
    Effect.gen(function* () {
      const client = yield* RpcClient.make(Api);
      return yield* Effect.result(
        client.WhoAmI(undefined, {
          headers: { authorization: `Bearer ${fakeToken.make(user)}` },
        }),
      );
    }).pipe(Effect.provide(toApi));

  it('makes the User from the email again, whatever id the token names', async () => {
    const WhoById = Rpc.make('WhoById', { success: Schema.String }).pipe(
      Authz.required,
    );
    const ById = RpcGroup.make(WhoById);
    const result = await Effect.runPromise(
      Effect.scoped(
        Effect.gen(function* () {
          const client = yield* RpcClient.make(ById);
          return yield* client.WhoById(undefined, {
            headers: {
              authorization: `Bearer ${fakeToken.make({ id: 'real-user-id', email: 'ada@kestack.test', name: 'Ada' })}`,
            },
          });
        }).pipe(
          Effect.provide(
            rpcTo(
              ById,
              serve(
                fakeGuard({ callers }),
                ById,
                ById.toLayer({
                  WhoById: () => Effect.map(Authz.User, ({ user }) => user.id),
                }),
              ),
            ),
          ),
        ),
      ),
    );
    expect(result).toBe('local_YWRhQGtlc3RhY2sudGVzdA');
  });

  it('is unauthenticated for a token naming an email outside kestack.test', async () => {
    for (const email of ['ada@example.com', 'tess@example.test'])
      expect(
        await Effect.runPromise(
          Effect.scoped(callWith({ id: 'real-user-id', email, name: 'x' })),
        ),
      ).toMatchObject({ failure: { _tag: 'Unauthenticated' } });
  });

  it('puts a fake User on a Sign-in of its own behind every call, as a device holds one', async () => {
    const WhoSignedIn = Rpc.make('WhoSignedIn', {
      success: Schema.String,
    }).pipe(Authz.required);
    const Signed = RpcGroup.make(WhoSignedIn);
    const as = fakeSignIn('Ada@kestack.test', 'laptop');
    const result = await Effect.runPromise(
      Effect.scoped(
        Effect.gen(function* () {
          const client = yield* RpcClient.make(Signed);
          return yield* client.WhoSignedIn();
        }).pipe(
          Effect.provide(
            rpcTo(
              Signed,
              serve(
                fakeGuard({ callers, as }),
                Signed,
                Signed.toLayer({
                  WhoSignedIn: () =>
                    Effect.map(Authz.User, (principal) =>
                      principal.kind === 'session'
                        ? `${principal.user.id} ${principal.session.id}`
                        : 'token',
                    ),
                }),
              ),
            ),
          ),
        ),
      ),
    );
    expect(result).toBe('local_YWRhQGtlc3RhY2sudGVzdA laptop');
    expect(fakeSignIn('ada@example.com', 'laptop')).toBeNull();
  });

  it("signs a device's calls as its own Sign-in, whoever the browser around it has active", async () => {
    const asDevice = (email: string) =>
      call.pipe(Effect.provide(fakeSigning(fakeSignIn(email, 'laptop'))));
    const [device, nobody, browser] = await run(
      Effect.gen(function* () {
        yield* Effect.flatMap(Accounts, (accounts) => accounts.signIn());
        return [
          yield* asDevice('ada@kestack.test'),
          yield* call.pipe(Effect.provide(fakeSigning(null))),
          yield* call,
        ] as const;
      }),
      fakeAccounts({ choose: queue({ email: 'tess@kestack.test' }) }),
    );
    expect(device).toMatchObject({ success: 'ada@kestack.test' });
    expect(nobody).toMatchObject({
      failure: { _tag: 'Unauthenticated', reason: 'Not signed in' },
    });
    expect(browser).toMatchObject({ success: 'tess@kestack.test' });
  });

  it("signs a device's calls with its DeviceSignIn, and none while it is signed out", async () => {
    const world = FakeWorld.make([signIn()]);
    const asDevice = call.pipe(Effect.provide(fakeDeviceSigning));
    const [before, after] = await Effect.runPromise(
      Effect.scoped(
        Effect.gen(function* () {
          const before = yield* asDevice;
          yield* world.control('signIn', 'SignInElsewhere', {
            email: 'ada@kestack.test',
            name: '',
          });
          return [before, yield* asDevice] as const;
        }),
      ).pipe(Effect.provide(world.layer)),
    );
    expect(before).toMatchObject({
      failure: { _tag: 'Unauthenticated', reason: 'Not signed in' },
    });
    expect(after).toMatchObject({ success: 'ada@kestack.test' });
  });

  it('is unauthenticated for any other credential', async () => {
    const Unsigned = Effect.gen(function* () {
      const client = yield* RpcClient.make(Api);
      return yield* Effect.result(
        client.WhoAmI(undefined, {
          headers: { authorization: 'Bearer real-session-token' },
        }),
      );
    }).pipe(Effect.provide(toApi));
    expect(await Effect.runPromise(Effect.scoped(Unsigned))).toMatchObject({
      failure: { _tag: 'Unauthenticated' },
    });
  });

  it('guards HttpApi the same way', async () => {
    const Me = HttpApiEndpoint.get('me', '/me', { success: Schema.String });
    const Group = Authz.required(HttpApiGroup.make('fake').add(Me));
    class HttpApiFake extends HttpApi.make('fake-api').add(Group) {}
    const HttpHandlers = HttpApiBuilder.group(HttpApiFake, 'fake', (handlers) =>
      handlers.handle('me', () =>
        Effect.map(Authz.User, ({ user }) => user.email),
      ),
    );
    const result = await run(
      Effect.gen(function* () {
        yield* (yield* Accounts).signIn();
        const client = yield* HttpApiClient.make(HttpApiFake, { baseUrl: URL });
        return yield* client.fake.me();
      }).pipe(
        Effect.provide(
          FetchHttpClient.layer.pipe(
            Layer.provideMerge(
              reach(
                serveHttpApi(fakeGuard({ callers }), HttpApiFake, HttpHandlers),
              ),
            ),
          ),
        ),
      ),
      fakeAccounts({ choose: queue({ email: 'tess@kestack.test' }) }),
    );
    expect(result).toBe('tess@kestack.test');
  });

  it('keeps the rules of a real Guard: an app it does not list is refused', async () => {
    const callAs = (app: string | null) => {
      const guard = fakeGuard({
        callers,
        as: fakeSignIn('ada@kestack.test', 'laptop', app),
      });
      return Effect.gen(function* () {
        const client = yield* RpcClient.make(Api);
        return yield* Effect.result(
          client.WhoAmI(undefined, {
            headers: { authorization: 'Bearer anything' },
          }),
        );
      }).pipe(
        Effect.scoped,
        Effect.provide(rpcTo(Api, serve(guard, Api, Handlers))),
        Effect.runPromise,
      );
    };
    expect(await callAs('laptop-app')).toMatchObject({
      success: 'ada@kestack.test',
    });
    expect(await callAs(null)).toMatchObject({ success: 'ada@kestack.test' });
    expect(await callAs('other')).toMatchObject({
      failure: { _tag: 'Forbidden' },
    });
  });
});
