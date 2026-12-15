import { Effect, Layer, Option, Schema, Stream, SubscriptionRef } from 'effect';
import { fakeSignIn } from '@kestack/auth-toolkit/fake';
import { Fake } from '@kestack/kabuki/fake';
import { Replica } from '@kestack/replica-toolkit';
import { AccountGroup, accountsOf } from '../../../replica/index.ts';
import {
  ClearFailed,
  type Kept,
  type Persistence,
  Storage,
} from '../contract/index.ts';

const Browser = Schema.Literals(['grants', 'refuses', 'unsupported']);

const Clearing = Schema.Literals(['works', 'fails']);

const StorageFakeState = Schema.Struct({
  browser: Browser,
  clearing: Clearing,
  persisted: Schema.Boolean,
  asked: Schema.Boolean,
  reloads: Schema.Finite,
  accounts: Schema.Array(Schema.String),
});
type StorageFakeState = typeof StorageFakeState.Type;

const KB = 1024;

const SHELL = 2_400 * KB;

const DEVICE = 2 * KB;

const LISTING = 18 * KB;

const LeftBehind = Replica.collection('left-behind', {
  group: AccountGroup,
  schema: Schema.Struct({ id: Schema.String }),
  id: 'id',
});

const leaving = new WeakMap<
  SubscriptionRef.SubscriptionRef<StorageFakeState>,
  (account: string) => Effect.Effect<void, string>
>();

const persistenceOf = (now: StorageFakeState): Persistence => {
  if (now.browser === 'unsupported') return 'unknown';
  if (now.persisted) return 'kept';
  return now.asked ? 'refused' : 'evictable';
};

const keptOf = (now: StorageFakeState): Kept => {
  const databases = [
    { name: 'device' as const, account: null, bytes: DEVICE },
    ...now.accounts.map((account) => ({
      name: 'listing' as const,
      account,
      bytes: LISTING,
    })),
  ];
  return {
    estimate:
      now.browser === 'unsupported'
        ? null
        : databases.reduce((sum, { bytes }) => sum + bytes, SHELL),
    persistence: persistenceOf(now),
    databases,
  };
};

const sameKept = (one: Kept, other: Kept) =>
  JSON.stringify(one) === JSON.stringify(other);

export const storage = Fake.make({
  name: 'storage',
  state: StorageFakeState,
  initial: {
    browser: 'grants',
    clearing: 'works',
    persisted: false,
    asked: false,
    reloads: 0,
    accounts: [],
  },
  controls: {
    LeaveData: Fake.control(
      StorageFakeState,
      Schema.Struct({ email: Schema.String }).annotate({
        description:
          "An Account at kestack.test that was once signed in on this browser left its data here, as the Account page keeps it; whether it is still signed in is the accounts fake's to say.",
      }),
      ({ email }, state) => {
        const leave = leaving.get(state);
        const id = fakeSignIn(email.trim(), '')?.user.id;
        if (!leave) return Effect.fail('Connect has not opened on this world.');
        if (!id)
          return Effect.fail(
            `Only an email at kestack.test signs in here, not ${email.trim()}.`,
          );
        return leave(id);
      },
    ),
    SetBrowser: Fake.control(
      StorageFakeState,
      Schema.Struct({ browser: Browser }).annotate({
        description:
          'How this browser answers when Connect asks it to keep its data: it grants it, refuses it (as Safari does for a page not on the Home Screen), or cannot say at all.',
      }),
      ({ browser }, state) =>
        SubscriptionRef.update(state, (now) => ({
          ...now,
          browser,
          persisted: browser === 'unsupported' ? false : now.persisted,
        })),
    ),
    SetClearing: Fake.control(
      StorageFakeState,
      Schema.Struct({ clearing: Clearing }).annotate({
        description:
          'Makes clearing Connect’s data fail, as when the browser will not delete a database, or work again.',
      }),
      ({ clearing }, state) =>
        SubscriptionRef.update(state, (now) => ({ ...now, clearing })),
    ),
  },
  layer: (state) =>
    Layer.effect(
      Storage,
      Effect.gen(function* () {
        const leftBehind = yield* Layer.build(LeftBehind.layer);
        const seen = ({ branches }: { branches: ReadonlyArray<string> }) =>
          SubscriptionRef.updateSome(state, (now) => {
            const accounts = accountsOf(branches);
            return now.accounts.join() === accounts.join()
              ? Option.none()
              : Option.some({ ...now, accounts });
          });
        yield* Effect.forkScoped(
          Stream.runForEach(AccountGroup.inspect.effect.stream, seen),
        );
        yield* Effect.acquireRelease(
          Effect.sync(() =>
            leaving.set(state, (account) =>
              LeftBehind.effect.upsert({ account }, [{ id: 'left' }]).pipe(
                Effect.provideContext(leftBehind),
                Effect.mapError(({ message }) => message),
              ),
            ),
          ),
          () => Effect.sync(() => leaving.delete(state)),
        );
        return Storage.of({
          kept: SubscriptionRef.changes(state).pipe(
            Stream.map(keptOf),
            Stream.changesWith(sameKept),
          ),
          persist: SubscriptionRef.update(state, (now) => ({
            ...now,
            asked: true,
            persisted: now.browser === 'grants',
          })),
          clear: Effect.gen(function* () {
            const now = yield* SubscriptionRef.get(state);
            if (now.clearing === 'fails')
              return yield* new ClearFailed({
                why: 'The browser would not delete a database.',
              });
            yield* SubscriptionRef.update(state, (then) => ({
              ...then,
              reloads: then.reloads + 1,
            }));
          }),
        });
      }),
    ),
});
