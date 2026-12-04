import { Context, Effect, Layer, Stream } from 'effect';
import { Accounts, type AccountsState } from '@kestack/auth-toolkit/client';
import { Store } from '@kestack/std-toolkit/replica';
import { Copies } from '../contract/index.ts';

const SIGNED_OUT = 'signed-out';

const OWNED = /^connect·(.+)$/;

const activeOf = (state: AccountsState) =>
  state._tag === 'SignedIn'
    ? state.active.id
    : state._tag === 'Checking'
      ? (state.last?.id ?? SIGNED_OUT)
      : SIGNED_OUT;

export const copiesLayer = (given: {
  readonly prefix: string;
  readonly make: (name: string) => Layer.Layer<Store>;
}) =>
  Layer.effectContext(
    Effect.gen(function* () {
      const accounts = yield* Accounts;
      const stores = new Map<string, Store['Service']>();
      const storeOf = (account: string) => {
        const kept = stores.get(account);
        if (kept) return kept;
        const made = Effect.runSync(
          Effect.scoped(
            Effect.map(
              Layer.build(given.make(`${given.prefix}/${account}`)),
              (context) => Context.get(context, Store),
            ),
          ),
        );
        stores.set(account, made);
        return made;
      };
      let active = activeOf(yield* accounts.current);
      yield* Effect.forkScoped(
        Stream.runForEach(accounts.state, (now) =>
          Effect.sync(() => {
            active = activeOf(now);
          }),
        ),
      );
      const owner = (instance: string) => OWNED.exec(instance)?.[1] ?? active;
      const store = Store.of({
        get name() {
          return `${given.prefix}/${active}`;
        },
        open: (instance, table) =>
          storeOf(owner(instance)).open(instance, table),
        list: Effect.suspend(() => storeOf(active).list),
        remove: (replica, ...key) =>
          Effect.suspend(() =>
            storeOf(owner(replica.instanceName(key[0] as never))).remove(
              replica,
              ...key,
            ),
          ),
        prune: (keep) => Effect.suspend(() => storeOf(active).prune(keep)),
      });
      const copies = Copies.of({
        forget: (account) =>
          Effect.suspend(() => storeOf(account).prune([])).pipe(
            Effect.catch((failed) =>
              Effect.logWarning(
                `Could not delete what this Device keeps for ${account}: ${failed.message}`,
              ),
            ),
            Effect.asVoid,
          ),
      });
      return Context.make(Store, store).pipe(Context.add(Copies, copies));
    }),
  );
