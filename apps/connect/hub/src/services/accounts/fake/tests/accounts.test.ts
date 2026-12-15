import 'fake-indexeddb/auto';
import { Effect, Exit, Fiber, Layer, Option, type Scope, Stream } from 'effect';
import type { AccountsState } from '@kestack/auth-toolkit/client';
import { FakeWorld } from '@kestack/kabuki/fake';
import { describe, expect, it } from 'vitest';
import { Accounts } from '../../contract/index.ts';
import { databasesLayer } from '../../../databases/fake/index.ts';
import { accounts } from '../index.ts';

type World = ReturnType<typeof worldOf>;

const worldOf = () => {
  const world = FakeWorld.make([accounts]);
  return { ...world, layer: Layer.provide(world.layer, databasesLayer) };
};

const run = <A, E>(
  body: (world: World) => Effect.Effect<A, E, Accounts | Scope.Scope>,
) =>
  Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const world = worldOf();
        const context = yield* Layer.build(
          Layer.provide(world.layer, Layer.succeed(FakeWorld.Playing, true)),
        );
        return yield* body(world).pipe(Effect.provideContext(context));
      }),
    ),
  );

const shown = (state: AccountsState) =>
  state._tag === 'Checking'
    ? 'Checking'
    : state._tag === 'SignedIn'
      ? state.accounts.map(({ email }) =>
          email === state.active.email ? `${email} *` : email,
        )
      : ['SignedOut', ...state.accounts.map(({ email }) => email)];

const now = Effect.flatMap(Accounts, ({ current }) =>
  Effect.map(current, shown),
);

const until = (test: (state: AccountsState) => boolean) =>
  Effect.flatMap(Accounts, ({ state }) =>
    state.pipe(Stream.filter(test), Stream.runHead),
  ).pipe(Effect.andThen(now));

const control = (world: World, name: string, payload: object = {}) =>
  world.control('accounts', name, payload);

const inAnotherTab = (world: World, email: string, name = '') =>
  control(world, 'SignInInAnotherTab', { email, name });

const settled = until((state) => state._tag !== 'Checking');

const first = Effect.flatMap(Accounts, ({ state }) =>
  state.pipe(Stream.runHead, Effect.map(Option.getOrNull)),
);

describe("Connect's accounts fake", () => {
  it('starts the client on its first use, its first check held while the Auth Worker is slow', async () => {
    expect(
      await run((world) =>
        Effect.gen(function* () {
          yield* control(world, 'SetAuthWorker', { authWorker: 'slow' });
          const fiber = yield* Effect.forkChild(settled);
          yield* Effect.sleep('20 millis');
          const held = yield* now;
          yield* control(world, 'SetAuthWorker', { authWorker: 'answering' });
          return [held, yield* Fiber.join(fiber)];
        }),
      ),
    ).toEqual(['Checking', ['SignedOut']]);
  });

  it('starts Checking the Account another tab signed in last, before it answers', async () => {
    const [opened, after] = await run((world) =>
      Effect.gen(function* () {
        yield* inAnotherTab(world, 'ada@kestack.test', 'Ada');
        const opened = yield* first;
        return [opened, yield* settled] as const;
      }),
    );
    expect(opened).toMatchObject({
      _tag: 'Checking',
      last: { email: 'ada@kestack.test', name: 'Ada' },
    });
    expect(after).toEqual(['ada@kestack.test *']);
  });

  it('runs the sign-in fake: a sign-in waits until SignInAs answers it', async () => {
    expect(
      await run((world) =>
        Effect.gen(function* () {
          const { signIn } = yield* Accounts;
          yield* settled;
          const fiber = yield* Effect.forkChild(signIn({ provider: 'google' }));
          yield* world.fakes.pipe(
            Stream.filter((fakes) => {
              const value = fakes.find(({ name }) => name === 'accounts')
                ?.value as {
                readonly signedIn: { readonly asking: unknown };
              };
              return value.signedIn.asking !== null;
            }),
            Stream.runHead,
          );
          yield* control(world, 'SignInAs', { email: 'ada', name: 'Ada' });
          yield* Fiber.join(fiber);
          return yield* now;
        }),
      ),
    ).toEqual(['ada@kestack.test *']);
  });

  it('SignInInAnotherTab: the app sees who another tab signed in at once, made active', async () => {
    expect(
      await run((world) =>
        Effect.gen(function* () {
          yield* settled;
          yield* inAnotherTab(world, 'ada@kestack.test');
          const first = yield* now;
          yield* inAnotherTab(world, 'grace@kestack.test', 'Grace');
          return [first, yield* now];
        }),
      ),
    ).toEqual([
      ['ada@kestack.test *'],
      ['ada@kestack.test', 'grace@kestack.test *'],
    ]);
  });

  it('SignInInAnotherTab refuses an email not at kestack.test', async () => {
    const exit = await run((world) =>
      Effect.exit(inAnotherTab(world, 'ada@example.com')),
    );
    expect(exit).toEqual(
      Exit.fail(
        'Only an email at kestack.test signs in here, not ada@example.com.',
      ),
    );
  });

  it('ShowTab: a Sign-in that ended shows once the tab is shown again', async () => {
    expect(
      await run((world) =>
        Effect.gen(function* () {
          yield* settled;
          yield* inAnotherTab(world, 'ada@kestack.test');
          yield* inAnotherTab(world, 'grace@kestack.test');
          yield* control(world, 'EndSignIn');
          const before = yield* now;
          yield* control(world, 'ShowTab');
          return [before, yield* until(({ _tag }) => _tag === 'SignedOut')];
        }),
      ),
    ).toEqual([
      ['ada@kestack.test', 'grace@kestack.test *'],
      ['SignedOut', 'ada@kestack.test'],
    ]);
  });

  it('EndSignInOf: a switch to an Account whose Sign-in ended fails, as the app still shows it', async () => {
    const [exit, after] = await run((world) =>
      Effect.gen(function* () {
        yield* settled;
        yield* inAnotherTab(world, 'ada@kestack.test');
        yield* inAnotherTab(world, 'grace@kestack.test');
        yield* control(world, 'EndSignInOf', { email: 'ada@kestack.test' });
        const { switchTo, current } = yield* Accounts;
        const state = yield* current;
        const ada = state._tag === 'SignedIn' ? state.accounts[0]!.id : '';
        return [yield* Effect.exit(switchTo(ada)), yield* now] as const;
      }),
    );
    expect(Exit.isFailure(exit)).toBe(true);
    expect(JSON.stringify(exit)).toContain(
      'That account is not signed in on this browser.',
    );
    expect(after).toEqual(['ada@kestack.test', 'grace@kestack.test *']);
  });

  it('EndSignInOf refuses an Account not signed in here', async () => {
    const exit = await run((world) =>
      Effect.exit(control(world, 'EndSignInOf', { email: 'ada@kestack.test' })),
    );
    expect(exit).toEqual(
      Exit.fail('ada@kestack.test is not signed in on this browser.'),
    );
  });

  it('SetAuthWorker slow: a switch waits until the Auth Worker answers again', async () => {
    expect(
      await run((world) =>
        Effect.gen(function* () {
          yield* settled;
          yield* inAnotherTab(world, 'ada@kestack.test');
          yield* inAnotherTab(world, 'grace@kestack.test');
          const { switchTo, current } = yield* Accounts;
          const state = yield* current;
          const ada = state._tag === 'SignedIn' ? state.accounts[0]!.id : '';
          yield* control(world, 'SetAuthWorker', { authWorker: 'slow' });
          const fiber = yield* Effect.forkChild(switchTo(ada));
          yield* Effect.sleep('20 millis');
          const waiting = yield* now;
          yield* control(world, 'SetAuthWorker', { authWorker: 'answering' });
          yield* Fiber.join(fiber);
          return [waiting, yield* now];
        }),
      ),
    ).toEqual([
      ['ada@kestack.test', 'grace@kestack.test *'],
      ['ada@kestack.test *', 'grace@kestack.test'],
    ]);
  });

  it('SetAuthWorker unreachable: each call fails as a request with no answer', async () => {
    const exit = await run((world) =>
      Effect.gen(function* () {
        yield* settled;
        yield* control(world, 'SetAuthWorker', { authWorker: 'unreachable' });
        const { signIn } = yield* Accounts;
        return yield* Effect.exit(signIn({ provider: 'google' }));
      }),
    );
    expect(Exit.isFailure(exit)).toBe(true);
    expect(JSON.stringify(exit)).toContain('AuthWorkerUnavailable');
  });
});
