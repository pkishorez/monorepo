import { Clock, Effect, Layer, PubSub, Semaphore, Stream } from 'effect';
import type { Entity } from '@kestack/std-toolkit/core';
import { DatabaseError } from '@kestack/std-toolkit/db';
import { type Note, NoteChanged, NoteNotFound } from '../../../../plugin.ts';
import { type NotesTable as Table, notesTable } from '../../../db/index.ts';
import { Notes } from '../contract/index.ts';

const SHELF = 'notes';

type Stored = Entity<Note & { readonly shelf: string }>;

const noteOf = ({ value }: Stored): Note => ({
  id: value.id,
  title: value.title,
  body: value.body,
  pinned: value.pinned,
  version: value.version,
  createdAt: value.createdAt,
  updatedAt: value.updatedAt,
});

const inOrder = (notes: ReadonlyArray<Note>): ReadonlyArray<Note> =>
  [...notes].sort(
    (a, b) => Number(b.pinned) - Number(a.pinned) || b.updatedAt - a.updatedAt,
  );

const everyNote = Effect.gen(function* () {
  const found: Array<Stored> = [];
  let after: Stored | undefined;
  while (true) {
    const { items, hasMore } = yield* notesTable.notes.query(
      'primary',
      { pk: { shelf: SHELF }, '>=': null },
      after === undefined ? {} : { after },
    );
    found.push(...items);
    after = items.at(-1);
    if (!hasMore || after === undefined) break;
  }
  return inOrder(found.filter(({ meta }) => meta._d !== true).map(noteOf));
});

const live = (id: string) =>
  Effect.flatMap(notesTable.notes.get({ shelf: SHELF, id }), (found) =>
    found === null || found.meta._d === true
      ? Effect.fail(new NoteNotFound({ id }))
      : Effect.succeed(found),
  );

const open = Effect.gen(function* () {
  const table = yield* Effect.context<Table>();
  const changed = yield* PubSub.unbounded<void>();
  const lock = yield* Semaphore.make(1);
  const over = <A, E>(
    effect: Effect.Effect<A, E | DatabaseError, Table>,
  ): Effect.Effect<A, Exclude<E, DatabaseError>> =>
    effect.pipe(
      Effect.provideContext(table),
      Effect.catchIf(
        (error): error is DatabaseError => error instanceof DatabaseError,
        Effect.die,
      ),
    ) as Effect.Effect<A, Exclude<E, DatabaseError>>;
  const told = <A, E>(effect: Effect.Effect<A, E | DatabaseError, Table>) =>
    Effect.tap(lock.withPermits(1)(over(effect)), () =>
      PubSub.publish(changed, undefined),
    );
  const write = (
    found: Stored,
    patch: (note: Note, at: number) => Partial<Note>,
  ) =>
    Effect.gen(function* () {
      const at = yield* Clock.currentTimeMillis;
      return noteOf(
        yield* notesTable.notes.getAndUpdate(
          { shelf: SHELF, id: found.value.id },
          {
            ...patch(noteOf(found), at),
            version: found.value.version + 1,
            updatedAt: at,
          },
        ),
      );
    });
  const change = (
    id: string,
    patch: (note: Note, at: number) => Partial<Note>,
  ) => told(Effect.flatMap(live(id), (found) => write(found, patch)));
  const list = over(everyNote);
  return Notes.of({
    list,
    read: (id: string) => Effect.map(over(live(id)), noteOf),
    create: (title: string, body = '') =>
      told(
        Effect.gen(function* () {
          const at = yield* Clock.currentTimeMillis;
          return noteOf(
            yield* notesTable.notes.insert({
              id: crypto.randomUUID(),
              shelf: SHELF,
              title: title.trim(),
              body,
              pinned: false,
              version: 1,
              createdAt: at,
              updatedAt: at,
            }),
          );
        }),
      ),
    save: (id: string, title: string, body: string, version: number) =>
      told(
        Effect.gen(function* () {
          const found = yield* live(id);
          if (found.value.version !== version)
            return yield* new NoteChanged({ note: noteOf(found) });
          return yield* write(found, () => ({ title, body }));
        }),
      ),
    append: (id: string, text: string) =>
      change(id, (note) => ({
        body: note.body === '' ? text : `${note.body}\n${text}`,
      })),
    pin: (id: string, pinned: boolean) => change(id, () => ({ pinned })),
    remove: (id: string) =>
      told(
        Effect.gen(function* () {
          yield* live(id);
          yield* notesTable.notes.delete({ shelf: SHELF, id });
        }),
      ),
    watch: Stream.unwrap(
      Effect.map(PubSub.subscribe(changed), (subscription) =>
        Stream.concat(
          Stream.succeed(undefined),
          Stream.fromSubscription(subscription),
        ).pipe(Stream.mapEffect(() => list)),
      ),
    ),
  });
});

export const NotesReal = Layer.effect(Notes, open);
