import { Context, Effect, PubSub, Schema, Stream } from 'effect';
import type { Entity } from '@kestack/std-toolkit/core';
import type { Wire } from '@kestack/std-toolkit/replica';
import {
  emailOf,
  HandleNotFound,
  isOpen,
  latestOpening,
  Letter,
  LinkNotFound,
  type Envelope,
  type Me,
  type Profile,
  type PublicLetter,
  type Sender,
  type Spot,
} from '../rpc/contract/index.ts';
import { vaultTable } from './table.ts';

export type VaultTable = Context.Context<
  Effect.Services<ReturnType<typeof vaultTable.letters.get>>
>;

type TableNeeds = Effect.Services<ReturnType<typeof vaultTable.letters.get>>;

const PAGE = 100;

const SOMEONE = 'Someone';

const encodeLetter = Schema.encodeEffect(Letter.entity);
const decodeLetter = Schema.decodeUnknownEffect(Letter.entity);

const wireOf = (letter: Entity<Letter>) =>
  Effect.orDie(encodeLetter(letter)) as Effect.Effect<Wire>;

const publicOf = ({ id, to, body, opensAt }: Letter, now: number) =>
  isOpen(opensAt, now)
    ? { _tag: 'Opened' as const, id, to, body, opensAt }
    : { _tag: 'Sealed' as const, id, to, opensAt };

const byOpening = (a: PublicLetter, b: PublicLetter) => {
  if (a._tag !== b._tag) return a._tag === 'Opened' ? -1 : 1;
  return a._tag === 'Opened' ? b.opensAt - a.opensAt : a.opensAt - b.opensAt;
};

export interface Writer {
  readonly account: string;
  readonly name: string;
  readonly handle: string;
}

export interface Draft {
  readonly id: string | null;
  readonly to: string;
  readonly body: string;
  readonly opensAt: number;
  readonly public: boolean;
  readonly recipients: ReadonlyArray<string>;
}

export interface VaultOptions {
  readonly table: VaultTable;
  readonly now: Effect.Effect<number>;
  readonly linkFor: (
    from: string,
    to: string,
    taken: number,
  ) => Effect.Effect<string>;
}

export const vaultRecords = ({ table, now, linkFor }: VaultOptions) =>
  Effect.gen(function* () {
    const changes = yield* PubSub.unbounded<Entity<Letter>>();

    const stored = <A, E>(work: Effect.Effect<A, E, TableNeeds>) =>
      Effect.orDie(Effect.provideContext(work, table));

    const told = (letter: Entity<Letter>) =>
      Effect.as(PubSub.publish(changes, letter), letter);

    const lettersSince = (account: string, after: Entity<Letter> | null) =>
      stored(
        Effect.gen(function* () {
          const found: Array<Entity<Letter>> = [];
          let cursor = after;
          while (true) {
            const { items, hasMore } = yield* vaultTable.letters.query(
              'byUpdate',
              { pk: { account }, '>=': null },
              { limit: PAGE, ...(cursor === null ? {} : { after: cursor }) },
            );
            found.push(...items);
            const last = items.at(-1);
            if (!hasMore || last === undefined) return found;
            cursor = last;
          }
        }),
      );

    const nameOf = (account: string) =>
      Effect.map(
        stored(vaultTable.authors.get({ account })),
        (author) => author?.value.name ?? SOMEONE,
      );

    const letterAt = (link: string) =>
      Effect.map(
        stored(
          vaultTable.letters.query('byLink', { pk: { link }, '>=': null }),
        ),
        ({ items }) => items.find(({ meta }) => !meta._d),
      );

    const freeLink = (account: string, to: string) =>
      Effect.gen(function* () {
        const from = yield* nameOf(account);
        for (let taken = 0; ; taken += 1) {
          const link = yield* linkFor(from, to, taken);
          const { items } = yield* stored(
            vaultTable.letters.query('byLink', { pk: { link }, '>=': null }),
          );
          if (items.length === 0) return link;
        }
      });

    const written = (account: string, draft: Draft) =>
      Effect.gen(function* () {
        const at = yield* now;
        const opensAt = Math.min(draft.opensAt, latestOpening(at));
        const recipients = [...new Set(draft.recipients.map(emailOf))];
        const kept = yield* stored(
          draft.id === null
            ? Effect.flatMap(freeLink(account, draft.to), (link) =>
                vaultTable.letters.insert({
                  id: link,
                  account,
                  to: draft.to,
                  body: draft.body,
                  link,
                  writtenAt: at,
                  opensAt,
                  public: draft.public,
                  recipients,
                }),
              )
            : vaultTable.letters.getAndUpdate(
                { account, id: draft.id },
                {
                  to: draft.to,
                  body: draft.body,
                  writtenAt: at,
                  opensAt,
                  public: draft.public,
                  recipients,
                },
              ),
        );
        return yield* told(kept);
      });

    const letters = (account: string, after: Wire | null) =>
      Stream.unwrap(
        Effect.gen(function* () {
          const live = yield* PubSub.subscribe(changes);
          const cursor =
            after === null ? null : yield* Effect.orDie(decodeLetter(after));
          const first = yield* lettersSince(account, cursor);
          const later = Stream.fromSubscription(live).pipe(
            Stream.filter((letter) => letter.value.account === account),
            Stream.mapEffect((letter) =>
              Effect.map(wireOf(letter), (wire) => [wire]),
            ),
          );
          const now = yield* Effect.forEach(first, wireOf);
          return Stream.concat(Stream.make(now), later);
        }),
      );

    const save = (account: string, draft: Draft) =>
      Effect.flatMap(written(account, draft), wireOf);

    const remove = (account: string, id: string) =>
      Effect.gen(function* () {
        const gone = yield* stored(vaultTable.letters.delete({ account, id }));
        return yield* wireOf(yield* told(gone));
      });

    const met = ({ account, name, handle }: Writer) =>
      Effect.gen(function* () {
        const known = yield* stored(vaultTable.authors.get({ account }));
        yield* stored(
          known === null
            ? vaultTable.authors.insert({ account, name, handle })
            : vaultTable.authors.getAndUpdate({ account }, { name, handle }),
        );
        const me: Me = { handle };
        return me;
      });

    const open = (link: string) =>
      Effect.gen(function* () {
        const letter = yield* letterAt(link);
        if (letter === undefined) return yield* new LinkNotFound({ link });
        const { account, to, body, writtenAt, opensAt } = letter.value;
        const from = yield* nameOf(account);
        const envelope: Envelope = isOpen(opensAt, yield* now)
          ? { _tag: 'Opened', from, to, body, writtenAt }
          : { _tag: 'Sealed', from, to, opensAt };
        return envelope;
      });

    const profile = (handle: string) =>
      Effect.gen(function* () {
        const { items } = yield* stored(
          vaultTable.authors.query('byHandle', { pk: { handle }, '>=': null }),
        );
        const author = items.find(({ meta }) => !meta._d);
        if (author === undefined) return yield* new HandleNotFound({ handle });
        const at = yield* now;
        const mine = yield* lettersSince(author.value.account, null);
        const letters = mine
          .filter(({ value, meta }) => !meta._d && value.public)
          .map(({ value }) => publicOf(value, at))
          .sort(byOpening);
        if (letters.length === 0) return yield* new HandleNotFound({ handle });
        const shown: Profile = { handle, name: author.value.name, letters };
        return shown;
      });

    const sharedWith = (account: string, email: string) =>
      Effect.gen(function* () {
        const reader = emailOf(email);
        const at = yield* now;
        const mine = yield* lettersSince(account, null);
        const sender: Sender = {
          from: account,
          name: yield* nameOf(account),
          letters: mine
            .filter(
              ({ value, meta }) =>
                !meta._d && value.recipients.includes(reader),
            )
            .map(({ value }) => publicOf(value, at))
            .sort(byOpening),
        };
        return sender;
      });

    const wroteElsewhere = (writer: Writer, letter: Omit<Draft, 'id'>) =>
      Effect.gen(function* () {
        yield* met(writer);
        const mine = yield* lettersSince(writer.account, null);
        const same = mine.find(
          ({ value, meta }) =>
            !meta._d &&
            value.to.trim().toLowerCase() === letter.to.trim().toLowerCase(),
        );
        yield* written(writer.account, {
          ...letter,
          id: same?.value.id ?? null,
          to: same?.value.to ?? letter.to.trim(),
        });
      });

    const moved = (account: string, { lat, lng, accuracy, at }: Spot) =>
      Effect.gen(function* () {
        const spot = { lat, lng, accuracy, at: Math.min(at, yield* now) };
        const known = yield* stored(vaultTable.whereabouts.get({ account }));
        yield* stored(
          known === null
            ? vaultTable.whereabouts.insert({ account, ...spot })
            : vaultTable.whereabouts.getAndUpdate({ account }, spot),
        );
      });

    const whereabouts = (account: string) =>
      Effect.map(
        stored(vaultTable.whereabouts.get({ account })),
        (known): Spot | null => {
          if (known === null || known.meta._d) return null;
          const { lat, lng, accuracy, at } = known.value;
          return { lat, lng, accuracy, at };
        },
      );

    return {
      letters,
      save,
      remove,
      met,
      open,
      profile,
      sharedWith,
      wroteElsewhere,
      moved,
      whereabouts,
    };
  });

export type VaultRecords = Effect.Success<ReturnType<typeof vaultRecords>>;
