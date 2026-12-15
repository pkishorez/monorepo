import {
  Effect,
  Layer,
  Schedule,
  Schema,
  Stream,
  SubscriptionRef,
} from 'effect';
import { Fake, FakeWorld } from '@kestack/kabuki/fake';
import { Store } from '@kestack/std-toolkit/replica';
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
});
type StorageFakeState = typeof StorageFakeState.Type;

const KB = 1024;

const SHELL = 2_400 * KB;

const DEVICE = 2 * KB;

const LISTING = 18 * KB;

const lookEvery = (playing: boolean) => (playing ? '10 millis' : '200 millis');

const persistenceOf = (now: StorageFakeState): Persistence => {
  if (now.browser === 'unsupported') return 'unknown';
  if (now.persisted) return 'kept';
  return now.asked ? 'refused' : 'evictable';
};

const keptOf = (
  now: StorageFakeState,
  accounts: ReadonlyArray<string>,
): Kept => {
  const databases = [
    { name: 'device' as const, account: null, bytes: DEVICE },
    ...accounts.map((account) => ({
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
  },
  controls: {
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
        const store = yield* Store;
        const playing = yield* FakeWorld.Playing;
        const listed = Stream.fromEffectSchedule(
          store.list.pipe(
            Effect.map((instances) =>
              instances
                .filter(({ replica }) => replica === 'listing')
                .map(({ key }) => key)
                .sort(),
            ),
            Effect.orElseSucceed(() => []),
          ),
          Schedule.spaced(lookEvery(playing)),
        );
        return Storage.of({
          kept: Stream.zipLatest(SubscriptionRef.changes(state), listed).pipe(
            Stream.map(([now, accounts]) => keptOf(now, accounts)),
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
