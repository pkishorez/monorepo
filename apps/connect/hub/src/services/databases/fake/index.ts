import {
  Context,
  Duration,
  Effect,
  Layer,
  Option,
  Schedule,
  Schema,
  SubscriptionRef,
} from 'effect';
import { fakeSignIn } from '@kestack/auth-toolkit/fake';
import { Fake, FakeWorld } from '@kestack/kabuki/fake';
import { IDB } from '@kestack/std-toolkit/db/idb';
import { RetryAfter, Store } from '@kestack/std-toolkit/replica';
import { IdbStore } from '@kestack/std-toolkit/replica/idb';
import { Databases } from '../contract/index.ts';

const Stored = Schema.Struct({ stored: Schema.Array(Schema.String) });
type Stored = typeof Stored.Type;

type Ref = SubscriptionRef.SubscriptionRef<Stored>;

const opened = new WeakMap<Ref, (id: string) => Effect.Effect<void, string>>();

const LISTING = 'listing·';

const lookEvery = (playing: boolean) => (playing ? '10 millis' : '200 millis');

const PLAYING_RETRY = Duration.millis(10);

const namesUnder = (root: string) =>
  Effect.promise(() => indexedDB.databases()).pipe(
    Effect.map((all) =>
      all
        .flatMap(({ name }) =>
          name?.startsWith(`${root}:`) ? [name.slice(root.length + 1)] : [],
        )
        .sort(),
    ),
  );

const made = (name: string) =>
  Effect.callback<void, string>((resume) => {
    const request = indexedDB.open(name);
    request.onsuccess = () => {
      request.result.close();
      resume(Effect.void);
    };
    request.onerror = () =>
      resume(
        Effect.fail(`The database could not be made: ${String(request.error)}`),
      );
  });

export const databases = Fake.make({
  name: 'databases',
  state: Stored,
  initial: { stored: [] },
  controls: {
    LeaveData: Fake.control(
      Stored,
      Schema.Struct({ email: Schema.String }).annotate({
        description:
          "An Account at kestack.test that was once signed in on this browser left its data here, its kept listing, as the Account page keeps it; whether it is still signed in is the accounts fake's to say.",
      }),
      ({ email }, state) => {
        const leave = opened.get(state);
        const id = fakeSignIn(email.trim(), '')?.user.id;
        if (!leave) return Effect.fail('Connect has not opened on this world.');
        if (!id)
          return Effect.fail(
            `Only an email at kestack.test signs in here, not ${email.trim()}.`,
          );
        return leave(id);
      },
    ),
  },
  layer: (state) =>
    Layer.unwrap(
      Effect.gen(function* () {
        const playing = yield* FakeWorld.Playing;
        const root = playing ? 'connect-story' : 'connect-fake';
        const level = Context.get(
          yield* Layer.build(IDB.under(Databases, root, { fresh: playing })),
          Databases,
        );
        const store = Context.get(
          yield* Layer.build(IdbStore.make({ name: level.nameOf('replica') })),
          Store,
        );
        const seen = Effect.flatMap(namesUnder(root), (stored) =>
          SubscriptionRef.updateSome(state, (now) =>
            now.stored.join() === stored.join()
              ? Option.none()
              : Option.some({ stored }),
          ),
        );
        yield* seen;
        yield* Effect.forkScoped(
          Effect.repeat(seen, Schedule.spaced(lookEvery(playing))),
        );
        yield* Effect.acquireRelease(
          Effect.sync(() =>
            opened.set(state, (id) =>
              made(`${level.nameOf('replica')}/${LISTING}${id}`).pipe(
                Effect.andThen(seen),
              ),
            ),
          ),
          () => Effect.sync(() => opened.delete(state)),
        );
        const prune: typeof store.prune = (keep) =>
          Effect.tap(store.prune(keep), () => seen);
        return Layer.mergeAll(
          playing ? Layer.succeed(RetryAfter, PLAYING_RETRY) : Layer.empty,
          Layer.succeed(Databases, level),
          Layer.succeed(
            Store,
            Store.of({
              ...store,
              prune,
              remove: (replica, ...key) =>
                Effect.tap(store.remove(replica, ...key), () => seen),
            }),
          ),
        );
      }),
    ),
});
