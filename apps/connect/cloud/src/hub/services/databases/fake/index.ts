import { Context, Effect, Layer, Schema, SubscriptionRef } from 'effect';
import { fakeSignIn } from '@kestack/auth-toolkit/fake';
import { Fake, FakeWorld } from '@kestack/kabuki/fake';
import { IDB } from '@kestack/std-toolkit/db/idb';
import { Databases } from '../contract/index.ts';

const Stored = Schema.Struct({ stored: Schema.Array(Schema.String) });
type Stored = typeof Stored.Type;

type Ref = SubscriptionRef.SubscriptionRef<Stored>;

const opened = new WeakMap<Ref, (id: string) => Effect.Effect<void, string>>();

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

const made = (database: { readonly open: () => Promise<IDBDatabase> }) =>
  Effect.tryPromise({
    try: () => database.open(),
    catch: (cause) => `The database could not be made: ${String(cause)}`,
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
          "An Account at kestack.test that was once signed in on this browser left its data here, its saved database, as the Account page keeps it; whether it is still signed in is the accounts fake's to say.",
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
        const seen = Effect.flatMap(namesUnder(root), (stored) =>
          SubscriptionRef.set(state, { stored }),
        );
        yield* seen;
        yield* Effect.acquireRelease(
          Effect.sync(() =>
            opened.set(state, (id) =>
              made(level.account.at(id).database('saved')).pipe(
                Effect.andThen(seen),
              ),
            ),
          ),
          () => Effect.sync(() => opened.delete(state)),
        );
        return Layer.succeed(Databases, {
          ...level,
          account: {
            ...level.account,
            keep: (ids) => Effect.tap(level.account.keep(ids), () => seen),
          },
        });
      }),
    ),
});
