import { Effect, Layer, Schema, SubscriptionRef } from 'effect';
import { fakeSignIn } from '@kestack/auth-toolkit/fake';
import { Fake, FakeWorld } from '@kestack/kabuki/fake';
import { IDB } from '@kestack/std-toolkit/db/idb';
import { Memory } from '@kestack/std-toolkit/db/memory';
import { IdbStore } from '@kestack/std-toolkit/replica/idb';
import { MemoryStore } from '@kestack/std-toolkit/replica/memory';
import { Vault } from '../contract/index.ts';
import { vaultTable } from '../../../server/db/index.ts';
import { vaultOver, VaultMode, VaultState } from './vault.ts';

const DATABASE = 'just-in-case-fake';

interface Letter {
  readonly email: string;
  readonly name: string;
  readonly to: string;
  readonly body: string;
}

type Writes = (letter: Letter) => Effect.Effect<void, string>;

const opened = new WeakMap<
  SubscriptionRef.SubscriptionRef<VaultState>,
  Writes
>();

const tableLayer = (playing: boolean) =>
  playing
    ? Memory.bind(vaultTable).layer
    : IDB.bind(vaultTable, {
        database: IDB.database({ databaseName: DATABASE }),
        mode: 'disposable',
      }).layer;

const storeLayer = (playing: boolean) =>
  playing ? MemoryStore.make() : IdbStore.make({ name: DATABASE });

export const vault = Fake.make({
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
      Schema.Struct({
        email: Schema.String,
        name: Schema.String,
        to: Schema.String,
        body: Schema.String,
      }).annotate({
        description:
          'This person (any email, or a bare name at kestack.test), named as given (blank for the email’s first part), writes a letter on another device, which counts as a visit: one to someone they already wrote to replaces that letter, any other is new. Open tabs see it at once.',
      }),
      (letter, state) => {
        const writes = opened.get(state);
        return writes === undefined
          ? Effect.fail('Just in Case has not opened on this world.')
          : writes(letter);
      },
    ),
  },
  layer: (state) =>
    Layer.unwrap(
      Effect.gen(function* () {
        const playing = yield* FakeWorld.Playing;
        const table = yield* Layer.build(tableLayer(playing));
        const { vault: made, wroteElsewhere } = yield* vaultOver(state, table);
        yield* Effect.acquireRelease(
          Effect.sync(() =>
            opened.set(state, ({ email, name, to, body }) => {
              const user = fakeSignIn(email.trim(), '')?.user;
              if (user === undefined)
                return Effect.fail(`${email.trim()} is not an email.`);
              if (to.trim() === '' || body.trim() === '')
                return Effect.fail(
                  'A letter needs someone to go to and words to say.',
                );
              return wroteElsewhere(
                { account: user.id, name: name.trim() || user.name },
                to,
                body,
              );
            }),
          ),
          () => Effect.sync(() => opened.delete(state)),
        );
        return Layer.merge(Layer.succeed(Vault, made), storeLayer(playing));
      }),
    ),
});
