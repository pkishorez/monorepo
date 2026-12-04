import { Context, Effect, Layer, type Scope, SubscriptionRef } from 'effect';
import { describe, expect, it } from 'vitest';
import { Accounts, AccountsState } from '@kestack/auth-toolkit/client';
import { Store } from '@kestack/std-toolkit/replica';
import { Copies } from '../contract/index.ts';
import { copiesLayer } from '../real/index.ts';

const person = (id: string) => ({
  id,
  email: `${id}@example.com`,
  name: id,
  image: null,
});

const ada = person('ada');
const bob = person('bob');

const world = Effect.gen(function* () {
  const state = yield* SubscriptionRef.make<AccountsState>(
    AccountsState.SignedIn({ active: ada, accounts: [ada, bob] }),
  );
  const pruned: Array<{ readonly name: string; readonly all: boolean }> = [];
  const accounts = Layer.succeed(Accounts, {
    state: SubscriptionRef.changes(state),
    current: SubscriptionRef.get(state),
  } as unknown as Accounts['Service']);
  const make = (name: string) =>
    Layer.succeed(Store, {
      name,
      prune: (keep: ReadonlyArray<unknown>) =>
        Effect.sync(() => {
          pruned.push({ name, all: keep.length === 0 });
          return [];
        }),
    } as unknown as Store['Service']);
  const context = yield* Layer.build(
    copiesLayer({ prefix: 'connect', make }).pipe(Layer.provide(accounts)),
  );
  const become = (next: AccountsState) =>
    Effect.andThen(SubscriptionRef.set(state, next), Effect.sleep('20 millis'));
  return {
    store: Context.get(context, Store),
    copies: Context.get(context, Copies),
    become,
    pruned,
  };
});

const run = <A, E>(effect: Effect.Effect<A, E, Scope.Scope>) =>
  Effect.runPromise(Effect.scoped(effect));

describe('what this Device keeps for each Account', () => {
  it('is the active Account’s own store, and follows a switch', () =>
    run(
      Effect.gen(function* () {
        const { store, become, pruned } = yield* world;
        expect(store.name).toBe('connect/ada');
        yield* become(
          AccountsState.SignedIn({ active: bob, accounts: [ada, bob] }),
        );
        expect(store.name).toBe('connect/bob');
        expect(pruned).toEqual([]);
      }),
    ));

  it('is deleted whole for the Account forgotten, whichever is active', () =>
    run(
      Effect.gen(function* () {
        const { copies, become, pruned } = yield* world;
        yield* become(AccountsState.SignedIn({ active: bob, accounts: [bob] }));
        yield* copies.forget('ada');
        expect(pruned).toEqual([{ name: 'connect/ada', all: true }]);
      }),
    ));
});
