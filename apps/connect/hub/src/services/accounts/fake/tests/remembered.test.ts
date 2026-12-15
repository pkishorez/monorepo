import 'fake-indexeddb/auto';
import { Effect, Layer, type Scope, Stream } from 'effect';
import type { AccountsState } from '@kestack/auth-toolkit/client';
import { FakeWorld } from '@kestack/kabuki/fake';
import { expect, it } from 'vitest';
import { Accounts } from '../../contract/index.ts';
import { databasesLayer } from '../../../databases/fake/index.ts';
import { accounts } from '../index.ts';

type World = ReturnType<typeof worldOf>;

const worldOf = () => {
  const world = FakeWorld.make([accounts]);
  return { ...world, layer: Layer.provide(world.layer, databasesLayer) };
};

const reload = <A, E>(
  playing: boolean,
  body: (world: World) => Effect.Effect<A, E, Accounts | Scope.Scope>,
) =>
  Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const world = worldOf();
        const context = yield* Layer.build(
          Layer.provide(world.layer, Layer.succeed(FakeWorld.Playing, playing)),
        );
        const answer = yield* body(world).pipe(Effect.provideContext(context));
        yield* Effect.sleep('50 millis');
        return answer;
      }),
    ),
  );

const shown = (state: AccountsState) =>
  state._tag === 'SignedIn'
    ? state.accounts.map(({ email }) =>
        email === state.active.email ? `${email} *` : email,
      )
    : [state._tag];

const settled = Effect.flatMap(Accounts, ({ state }) =>
  state.pipe(
    Stream.filter(({ _tag }) => _tag !== 'Checking'),
    Stream.runHead,
  ),
).pipe(
  Effect.andThen(Effect.flatMap(Accounts, ({ current }) => current)),
  Effect.map(shown),
);

const inAnotherTab = (world: World, email: string) =>
  world.control('accounts', 'SignInInAnotherTab', { email, name: '' });

it('a play neither loads nor keeps who is signed in, so a reload after it comes back to what was kept before', async () => {
  await reload(false, (world) =>
    Effect.andThen(settled, inAnotherTab(world, 'ada@kestack.test')),
  );
  const playing = await reload(true, (world) =>
    Effect.gen(function* () {
      const opened = yield* settled;
      yield* inAnotherTab(world, 'grace@kestack.test');
      return opened;
    }),
  );
  const after = await reload(false, () => settled);
  expect(playing).toEqual(['SignedOut']);
  expect(after).toEqual(['ada@kestack.test *']);
});
