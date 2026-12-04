import { Effect, Layer, Stream } from 'effect';
import type { Scope } from 'effect';
import { Runtime } from '@kestack/kabuki';
import { QueryCache } from '@kestack/kabuki/query';
import { View } from '@kestack/kabuki/react';
import { Loading, Router } from '@kestack/kabuki/routing';
import type { Instance } from '@kestack/kabuki/types';
import { Accounts, AccountsState } from '@kestack/auth-toolkit/client';
import { MemoryStore } from '@kestack/std-toolkit/replica/memory';
import { describe, expect, it, vi } from 'vitest';
import { HelloHttp } from '../../../apis/hello-http/index.ts';
import { HelloRpc } from '../../../apis/hello-rpc/index.ts';
import { PocketRpc } from '../../../apis/pocket/index.ts';
import { Forecasts, Pages, router } from '../index.ts';

/*
 * The Queries page over a Forecasts service that answers in 50 ms. It reads
 * the weather of the city picked through the Query cache: Pending, then
 * ready; another city keeps the last answer, changing, until its own
 * arrives, and one read before is ready at once. A report shows at once
 * while the page is Saving, and is taken back when the service refuses it.
 */

const signedOut = Layer.succeed(
  Accounts,
  Accounts.of({
    state: Stream.make(AccountsState.SignedOut({ accounts: [] })),
    current: Effect.succeed(AccountsState.SignedOut({ accounts: [] })),
    check: Effect.succeed(AccountsState.SignedOut({ accounts: [] })),
    signIn: () => Effect.void,
    signOut: () => Effect.void,
    signOutAll: Effect.void,
    switchTo: () => Effect.void,
  }),
);

const services = Layer.mergeAll(
  signedOut,
  Layer.succeed(HelloHttp, {} as HelloHttp['Service']),
  Layer.succeed(HelloRpc, {} as HelloRpc['Service']),
  Layer.succeed(PocketRpc, {} as PocketRpc['Service']),
  MemoryStore.make(),
  Forecasts.answeringIn(50),
  Loading.memory(router, router.loaders({} as never)),
  QueryCache.layer(),
);

const Root = Router.view(
  router,
  View.make(Pages.AppLive, () => null),
);

const run = <A>(effect: Effect.Effect<A, never, Scope.Scope>) =>
  Effect.runPromise(Effect.scoped(effect));
const eventually = (assertion: () => void) =>
  Effect.promise(() => vi.waitFor(assertion, { timeout: 1000, interval: 5 }));

const walk = (at: Instance): ReadonlyArray<Instance> => [
  at,
  ...Object.values(at.children).flatMap((child) =>
    ((Array.isArray(child) ? child : [child]) as Array<Instance>).flatMap(walk),
  ),
];

type Page = {
  readonly state: { readonly _tag: string };
  readonly model: {
    readonly draft: number | null;
    readonly refuseNext: boolean;
    readonly refused: string | null;
  };
  readonly data: {
    readonly weather: {
      readonly status: string;
      readonly value: {
        readonly _tag: string;
        readonly value?: { readonly city: string; readonly temp: number };
        readonly fetching?: boolean;
        readonly error?: { readonly reason: string };
      };
    };
  };
};

const opened = Effect.gen(function* () {
  const app = yield* Runtime.scoped(Root.actor, {
    input: Root.startAt('/queries'),
    layer: services,
  });
  const at = () =>
    app.at(
      walk(app.snapshot.root).find((each) => each.actor === 'Queries')!.address,
    )!;
  return {
    page: () => at() as unknown as Page,
    weather: () => (at() as unknown as Page).data.weather,
    send: (message: {
      readonly _tag: string;
      readonly [field: string]: unknown;
    }) => at().send(message as never),
  };
});

describe('the weather, on the Queries page', () => {
  it('is Pending, then ready; another city keeps the last answer, changing; one read before is ready at once', () =>
    run(
      Effect.gen(function* () {
        const page = yield* opened;
        expect(page.weather()).toEqual({
          status: 'initial',
          value: { _tag: 'Pending' },
        });
        yield* eventually(() =>
          expect(page.weather()).toMatchObject({
            status: 'ready',
            value: { _tag: 'Success', value: { city: 'Lisbon', temp: 21 } },
          }),
        );
        page.send({ _tag: 'Picked', city: 'Oslo' });
        yield* eventually(() =>
          expect(page.weather()).toMatchObject({
            status: 'changing',
            value: { value: { city: 'Lisbon' } },
          }),
        );
        yield* eventually(() =>
          expect(page.weather()).toMatchObject({
            status: 'ready',
            value: { value: { city: 'Oslo', temp: -3 } },
          }),
        );
        page.send({ _tag: 'Picked', city: 'Lisbon' });
        yield* eventually(() =>
          expect(page.weather()).toMatchObject({
            status: 'ready',
            value: { value: { city: 'Lisbon' }, fetching: false },
          }),
        );
      }),
    ));

  it('fails for a city with no station', () =>
    run(
      Effect.gen(function* () {
        const page = yield* opened;
        page.send({ _tag: 'Picked', city: 'Atlantis' });
        yield* eventually(() =>
          expect(page.weather()).toMatchObject({
            status: 'ready',
            value: {
              _tag: 'Failure',
              error: { reason: 'No station reports from Atlantis' },
            },
          }),
        );
      }),
    ));

  it('reloads the city shown, fresh or not', () =>
    run(
      Effect.gen(function* () {
        const page = yield* opened;
        yield* eventually(() =>
          expect(page.weather().value._tag).toBe('Success'),
        );
        page.send({ _tag: 'Reloaded' });
        yield* eventually(() =>
          expect(page.weather().value.fetching).toBe(true),
        );
        yield* eventually(() =>
          expect(page.weather().value.fetching).toBe(false),
        );
      }),
    ));
});

describe('a report, on the Queries page', () => {
  it('shows at once while Saving, and stays once the service accepts it', () =>
    run(
      Effect.gen(function* () {
        const page = yield* opened;
        yield* eventually(() =>
          expect(page.weather().value._tag).toBe('Success'),
        );
        page.send({ _tag: 'Adjusted', by: 2 });
        page.send({ _tag: 'Reported' });
        yield* eventually(() => {
          expect(page.page().state._tag).toBe('Saving');
          expect(page.weather().value.value?.temp).toBe(23);
        });
        yield* eventually(() => expect(page.page().state._tag).toBe('Idle'));
        yield* eventually(() =>
          expect(page.weather().value).toMatchObject({
            value: { temp: 23 },
            fetching: false,
          }),
        );
        expect(page.page().model.draft).toBeNull();
      }),
    ));

  it('is taken back once the service refuses it', () =>
    run(
      Effect.gen(function* () {
        const page = yield* opened;
        yield* eventually(() =>
          expect(page.weather().value._tag).toBe('Success'),
        );
        page.send({ _tag: 'RefusalToggled', refuse: true });
        page.send({ _tag: 'Adjusted', by: 5 });
        page.send({ _tag: 'Reported' });
        yield* eventually(() =>
          expect(page.weather().value.value?.temp).toBe(26),
        );
        yield* eventually(() => expect(page.page().state._tag).toBe('Idle'));
        expect(page.weather().value.value?.temp).toBe(21);
        expect(page.page().model).toMatchObject({
          refuseNext: false,
          refused: 'The station in Lisbon disagrees',
        });
      }),
    ));
});
