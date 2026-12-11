import { Effect, Queue, Stream } from 'effect';
import { Navigation } from '@kestack/kabuki/routing';
import type { LoaderEntry } from '@kestack/kabuki/routing/types';
import { Api, type Accounts } from './api/index.ts';

export const readyData = <D>(loader: LoaderEntry<D>): D | undefined =>
  loader.value._tag === 'Success' ? loader.value.value : undefined;

const same = (
  shown: Accounts,
  now: {
    readonly active: string | null;
    readonly accounts: ReadonlyArray<{ readonly id: string }>;
  },
) =>
  shown.active === now.active &&
  shown.list.length === now.accounts.length &&
  shown.list.every((account) =>
    now.accounts.some(({ id }) => id === account.id),
  );

export const followAccounts = (drawn: Stream.Stream<Accounts | undefined>) =>
  Effect.gen(function* () {
    const api = yield* Api;
    const navigation = yield* Navigation;
    const shown = yield* Queue.sliding<void>(1);
    yield* Effect.acquireRelease(
      Effect.sync(() =>
        api.onShown(() => void Queue.offerUnsafe(shown, undefined)),
      ),
      (stop) => Effect.sync(stop),
    );
    const check = Effect.gen(function* () {
      const accounts = yield* Stream.runHead(
        Stream.filter(drawn, (each) => each !== undefined),
      );
      if (accounts._tag === 'None') return;
      const now = yield* api.accounts;
      if (!same(accounts.value, now)) yield* navigation.reload({ anew: true });
    }).pipe(Effect.ignore);
    return yield* Effect.forever(Effect.andThen(Queue.take(shown), check));
  });

export const followPageAccounts = <
  S extends {
    readonly data: {
      readonly loader: LoaderEntry<{ readonly accounts: Accounts }>;
    };
  },
>(self: {
  readonly changes: Stream.Stream<S>;
}) =>
  followAccounts(
    Stream.map(self.changes, ({ data }) => readyData(data.loader)?.accounts),
  );
