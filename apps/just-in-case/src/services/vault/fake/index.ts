import { Effect, Layer, Schema, SubscriptionRef } from 'effect';
import { fakeSignIn } from '@kestack/auth-toolkit/fake';
import { Fake, FakeWorld } from '@kestack/kabuki/fake';
import { IDB } from '@kestack/std-toolkit/db/idb';
import { Memory } from '@kestack/std-toolkit/db/memory';
import { IdbStore } from '@kestack/std-toolkit/replica/idb';
import { MemoryStore } from '@kestack/std-toolkit/replica/memory';
import { Vault } from '../contract/index.ts';
import { vaultTable } from '../../../server/db/index.ts';
import { vaultOver, VaultMode, VaultState, type Point } from './vault.ts';

const DATABASE = 'just-in-case-fake';

const Letter = Schema.Struct({
  email: Schema.String,
  name: Schema.String,
  to: Schema.String,
  body: Schema.String,
  opensInDays: Schema.Finite,
  public: Schema.Boolean,
  recipients: Schema.Array(Schema.String),
});
type Letter = typeof Letter.Type;

const Sharer = Schema.Struct({
  email: Schema.String,
  name: Schema.String,
  with: Schema.String,
});

const Locator = Schema.Struct({
  email: Schema.String,
  name: Schema.String,
  with: Schema.String,
  place: Schema.String,
  accepted: Schema.Boolean,
});
type Locator = typeof Locator.Type;

const Mover = Schema.Struct({
  email: Schema.String,
  place: Schema.String,
});
type Mover = typeof Mover.Type;

interface Opened {
  readonly writes: (letter: Letter) => Effect.Effect<void, string>;
  readonly locates: (locator: Locator) => Effect.Effect<void, string>;
  readonly moves: (mover: Mover) => Effect.Effect<void, string>;
}

interface Places {
  readonly pointOf: (place: string) => Point | null;
  readonly unknownPlace: (place: string) => string;
}

const nameOf = (email: string) => {
  const first = email.trim().split('@')[0] ?? '';
  return first.slice(0, 1).toUpperCase() + first.slice(1);
};

const sharedLetters = (to: string) => [
  {
    to,
    body: 'I hope you never need this one. But if you do: **you were always the brave one**, even when you didn’t feel it.\n\nCall your brother. Water the fig tree. Don’t keep my sweaters out of guilt.',
    opensInDays: -30,
  },
  {
    to: `${to}, on your birthday`,
    body: 'Happy birthday. Go somewhere you have never been, and eat the cake first.',
    opensInDays: 1,
  },
  {
    to: `${to}, in ten years`,
    body: 'Ten years on. I wonder who you have become.',
    opensInDays: 3650,
  },
];

const opened = new WeakMap<
  SubscriptionRef.SubscriptionRef<VaultState>,
  Opened
>();

const NOT_OPEN = 'Just in Case has not opened on this world.';

const using = <A>(
  state: SubscriptionRef.SubscriptionRef<VaultState>,
  run: (world: Opened) => Effect.Effect<A, string>,
) => {
  const world = opened.get(state);
  return world === undefined ? Effect.fail(NOT_OPEN) : run(world);
};

const authorOf = (email: string, name: string) => {
  const user = fakeSignIn(email.trim(), '')?.user;
  return user === undefined
    ? Effect.fail(`${email.trim()} is not an email.`)
    : Effect.succeed({
        account: user.id,
        name: name.trim() || user.name,
        email: user.email,
      });
};

const tableLayer = (playing: boolean) =>
  playing
    ? Memory.bind(vaultTable).layer
    : IDB.bind(vaultTable, {
        database: IDB.database({ databaseName: DATABASE }),
        mode: 'disposable',
      }).layer;

const storeLayer = (playing: boolean) =>
  playing ? MemoryStore.make() : IdbStore.make({ name: DATABASE });

export const vault = ({ pointOf, unknownPlace }: Places) =>
  Fake.make({
    name: 'vault',
    state: VaultState,
    initial: { vault: 'answering' },
    controls: {
      SetVault: Fake.control(
        VaultState,
        Schema.Struct({ vault: VaultMode }).annotate({
          description:
            'How the vault answers from now on, for the author and the people they wrote to alike: slow holds every read and write until it answers again; unreachable fails each at once and drops every live feed, as a lost connection does.',
        }),
        ({ vault: mode }, state) =>
          SubscriptionRef.update(state, (now) => ({ ...now, vault: mode })),
      ),
      Wrote: Fake.control(
        VaultState,
        Letter.annotate({
          description:
            'This person (any email, or a bare name at kestack.test), named as given (blank for the email’s first part), writes a letter on another device that opens this many days from now (0 or less: already open), listed on their public page when public and shared with each recipient’s email, inviting each the first time. One to someone they already wrote to replaces that letter, any other is new. Open tabs see it at once.',
        }),
        (letter, state) => using(state, ({ writes }) => writes(letter)),
      ),
      SharesLetters: Fake.control(
        VaultState,
        Sharer.annotate({
          description:
            'Someone shares letters with you: this person (any email, or a bare name at kestack.test), named as given, writes three letters to the email in `with`, one open a month ago, one opening tomorrow and one in ten years, and invites that email to read them. Sign in with that email to see the invite.',
        }),
        ({ email, name, with: reader }, state) =>
          using(state, ({ writes }) =>
            Effect.forEach(
              sharedLetters(nameOf(reader)),
              (letter) =>
                writes({
                  email,
                  name,
                  ...letter,
                  public: false,
                  recipients: [reader],
                }),
              { discard: true },
            ),
          ),
      ),
      SharesLocation: Fake.control(
        VaultState,
        Locator.annotate({
          description:
            'Someone shares their location: this person (any email, or a bare name at kestack.test), named as given, stands at a place (Camden, Greenwich, Paris…, or lat,lng) and shares where they are with the email in `with`. Accepted: that email took their invite before, so they show on its map at once; otherwise it waits as an invite.',
        }),
        (locator, state) => using(state, ({ locates }) => locates(locator)),
      ),
      Moves: Fake.control(
        VaultState,
        Mover.annotate({
          description:
            'They move: this person, by email, is now at a place (Camden, Greenwich, Paris…, or lat,lng). Everyone they share their location with sees them there on the next update.',
        }),
        (mover, state) => using(state, ({ moves }) => moves(mover)),
      ),
    },
    layer: (state) =>
      Layer.unwrap(
        Effect.gen(function* () {
          const playing = yield* FakeWorld.Playing;
          const table = yield* Layer.build(tableLayer(playing));
          const {
            vault: made,
            wrote,
            sharesLocation,
            moves,
          } = yield* vaultOver(state, table);
          const at = (place: string) => {
            const point = pointOf(place);
            return point === null
              ? Effect.fail(unknownPlace(place))
              : Effect.succeed(point);
          };
          yield* Effect.acquireRelease(
            Effect.sync(() =>
              opened.set(state, {
                writes: ({ email, name, ...letter }) =>
                  Effect.gen(function* () {
                    const author = yield* authorOf(email, name);
                    if (letter.to.trim() === '' || letter.body.trim() === '')
                      return yield* Effect.fail(
                        'A letter needs someone to go to and words to say.',
                      );
                    yield* wrote(author, letter);
                  }),
                locates: ({ email, name, with: reader, place, accepted }) =>
                  Effect.gen(function* () {
                    const author = yield* authorOf(email, name);
                    const point = yield* at(place);
                    yield* sharesLocation(author, reader, point, accepted);
                  }),
                moves: ({ email, place }) =>
                  Effect.gen(function* () {
                    const { account } = yield* authorOf(email, '');
                    yield* moves(account, yield* at(place));
                  }),
              }),
            ),
            () => Effect.sync(() => opened.delete(state)),
          );
          return Layer.merge(Layer.succeed(Vault, made), storeLayer(playing));
        }),
      ),
  });
