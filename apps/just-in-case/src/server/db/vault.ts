import { Context, Effect, PubSub, Schema, Stream } from 'effect';
import type { Entity } from '@kestack/std-toolkit/core';
import type { Wire } from '@kestack/std-toolkit/replica';
import {
  DEFAULT_WAIT,
  isOpen,
  Letter,
  LinkNotFound,
  opensAt,
  type Envelope,
  type Pulse,
  type WaitDays,
} from '../rpc/contract/index.ts';
import { Author, vaultTable } from './table.ts';

export type VaultTable = Context.Context<
  Effect.Services<ReturnType<typeof vaultTable.letters.get>>
>;

type TableNeeds = Effect.Services<ReturnType<typeof vaultTable.letters.get>>;

type AuthorRecord = typeof Author.Type;

type Stored = Entity<Letter> | Entity<AuthorRecord>;

const PAGE = 100;

const encodeLetter = Schema.encodeEffect(Letter.entity);
const decodeLetter = Schema.decodeUnknownEffect(Letter.entity);

const isLetter = (stored: Stored): stored is Entity<Letter> =>
  stored.meta._e === Letter.name;

const pulseOf = ({ value }: Entity<AuthorRecord>): Pulse => ({
  account: value.account,
  name: value.name,
  lastSeen: value.lastSeen,
  waitDays: value.waitDays,
});

const wireOf = (letter: Entity<Letter>) =>
  Effect.orDie(encodeLetter(letter)) as Effect.Effect<Wire>;

export interface Writer {
  readonly account: string;
  readonly name: string;
}

export interface Draft {
  readonly id: string | null;
  readonly to: string;
  readonly body: string;
}

export interface VaultOptions {
  readonly table: VaultTable;
  readonly now: Effect.Effect<number>;
  readonly linkFor: (
    writer: Writer,
    to: string,
    taken: number,
  ) => Effect.Effect<string>;
}

export const vaultRecords = ({ table, now, linkFor }: VaultOptions) =>
  Effect.gen(function* () {
    const changes = yield* PubSub.unbounded<Stored>();

    const stored = <A, E>(work: Effect.Effect<A, E, TableNeeds>) =>
      Effect.orDie(Effect.provideContext(work, table));

    const told = <S extends Stored>(entity: S) =>
      Effect.as(PubSub.publish(changes, entity), entity);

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

    const authorOf = (account: string) =>
      stored(vaultTable.authors.get({ account }));

    const visited = ({ account, name }: Writer) =>
      Effect.gen(function* () {
        const at = yield* now;
        const known = yield* authorOf(account);
        const kept = yield* stored(
          known === null
            ? vaultTable.authors.insert({
                account,
                name,
                lastSeen: at,
                waitDays: DEFAULT_WAIT,
              })
            : vaultTable.authors.getAndUpdate(
                { account },
                { name, lastSeen: at },
              ),
        );
        return yield* told(kept);
      });

    const letterAt = (link: string) =>
      Effect.map(
        stored(
          vaultTable.letters.query('byLink', { pk: { link }, '>=': null }),
        ),
        ({ items }) => items.find(({ meta }) => !meta._d),
      );

    const freeLink = (writer: Writer, to: string) =>
      Effect.gen(function* () {
        for (let taken = 0; ; taken += 1) {
          const link = yield* linkFor(writer, to, taken);
          const { items } = yield* stored(
            vaultTable.letters.query('byLink', { pk: { link }, '>=': null }),
          );
          if (items.length === 0) return link;
        }
      });

    const written = (writer: Writer, draft: Draft) =>
      Effect.gen(function* () {
        const at = yield* now;
        const kept = yield* stored(
          draft.id === null
            ? Effect.flatMap(freeLink(writer, draft.to), (link) =>
                vaultTable.letters.insert({
                  id: link,
                  account: writer.account,
                  to: draft.to,
                  body: draft.body,
                  link,
                  writtenAt: at,
                }),
              )
            : vaultTable.letters.getAndUpdate(
                { account: writer.account, id: draft.id },
                { to: draft.to, body: draft.body, writtenAt: at },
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
            Stream.filter(
              (change): change is Entity<Letter> =>
                isLetter(change) && change.value.account === account,
            ),
            Stream.mapEffect((letter) =>
              Effect.map(wireOf(letter), (wire) => [wire]),
            ),
          );
          const now = yield* Effect.forEach(first, wireOf);
          return Stream.concat(Stream.make(now), later);
        }),
      );

    const pulse = (account: string) =>
      Stream.unwrap(
        Effect.gen(function* () {
          const live = yield* PubSub.subscribe(changes);
          const first = yield* authorOf(account);
          const later = Stream.fromSubscription(live).pipe(
            Stream.filter(
              (change): change is Entity<AuthorRecord> =>
                !isLetter(change) && change.value.account === account,
            ),
            Stream.map(pulseOf),
          );
          return Stream.concat(
            Stream.make(first === null ? null : pulseOf(first)),
            later,
          );
        }),
      );

    const save = (writer: Writer, draft: Draft) =>
      Effect.flatMap(written(writer, draft), wireOf);

    const remove = (account: string, id: string) =>
      Effect.gen(function* () {
        const gone = yield* stored(vaultTable.letters.delete({ account, id }));
        return yield* wireOf(yield* told(gone));
      });

    const checkIn = (writer: Writer) => Effect.map(visited(writer), pulseOf);

    const setWait = (writer: Writer, waitDays: WaitDays) =>
      Effect.gen(function* () {
        const known = yield* authorOf(writer.account);
        const at = yield* now;
        const kept = yield* stored(
          known === null
            ? vaultTable.authors.insert({
                account: writer.account,
                name: writer.name,
                lastSeen: at,
                waitDays,
              })
            : vaultTable.authors.getAndUpdate(
                { account: writer.account },
                { waitDays },
              ),
        );
        return pulseOf(yield* told(kept));
      });

    const open = (link: string) =>
      Effect.gen(function* () {
        const letter = yield* letterAt(link);
        if (letter === undefined) return yield* new LinkNotFound({ link });
        const author = yield* authorOf(letter.value.account);
        const seen = author?.value ?? {
          name: 'Someone',
          lastSeen: letter.value.writtenAt,
          waitDays: DEFAULT_WAIT,
        };
        const at = yield* now;
        const envelope: Envelope = isOpen(seen, at)
          ? {
              _tag: 'Opened',
              from: seen.name,
              to: letter.value.to,
              body: letter.value.body,
              writtenAt: letter.value.writtenAt,
            }
          : {
              _tag: 'Sealed',
              from: seen.name,
              to: letter.value.to,
              lastSeen: seen.lastSeen,
              opensAt: opensAt(seen),
            };
        return envelope;
      });

    const nameOf = (account: string) =>
      Effect.map(
        authorOf(account),
        (author) => author?.value.name ?? 'Someone',
      );

    const wroteElsewhere = (writer: Writer, to: string, body: string) =>
      Effect.gen(function* () {
        yield* visited(writer);
        const mine = yield* lettersSince(writer.account, null);
        const same = mine.find(
          ({ value, meta }) =>
            !meta._d &&
            value.to.trim().toLowerCase() === to.trim().toLowerCase(),
        );
        yield* written(writer, {
          id: same?.value.id ?? null,
          to: same?.value.to ?? to.trim(),
          body,
        });
      });

    return {
      letters,
      pulse,
      save,
      remove,
      checkIn,
      setWait,
      open,
      nameOf,
      wroteElsewhere,
    };
  });

export type VaultRecords = Effect.Success<ReturnType<typeof vaultRecords>>;
