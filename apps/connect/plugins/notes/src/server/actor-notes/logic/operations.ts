import { Clock, Effect, Stream } from 'effect';
import type { Entity } from '@kestack/std-toolkit/core';
import type { InstanceOf, OperationsOf } from '@kestack/kabuki/types';
import {
  type Note,
  NoteChanged,
  NoteNotFound,
} from '../../../contract/index.ts';
import { notesTable } from '../../db/index.ts';
import type { NotesShape } from './shared/index.ts';

const SHELF = 'notes';

type Stored = Entity<Note & { readonly shelf: string }>;

type Held = InstanceOf<typeof NotesShape>;

type Asker = Parameters<
  NonNullable<OperationsOf<typeof NotesShape>['list']>
>[0];

const noteOf = ({ value }: Stored): Note => ({
  id: value.id,
  title: value.title,
  body: value.body,
  pinned: value.pinned,
  version: value.version,
  createdAt: value.createdAt,
  updatedAt: value.updatedAt,
});

export const everyNote = Effect.gen(function* () {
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
  return found.filter(({ meta }) => meta._d !== true).map(noteOf);
});

const isRead = (held: Held) => held.state._tag !== 'Opening';

const notesIn = ({ state, model }: Held) =>
  state._tag === 'Failed'
    ? Effect.die(new Error(`The notes could not be read: ${state.why}`))
    : Effect.succeed(model.notes);

const opened = (self: Asker) => Effect.flatMap(self.until(isRead), notesIn);

const found = (notes: ReadonlyArray<Note>, id: string) => {
  const note = notes.find((kept) => kept.id === id);
  return note === undefined
    ? Effect.fail(new NoteNotFound({ id }))
    : Effect.succeed(note);
};

const inTurn = <A, E, R>(
  self: Asker,
  write: (notes: ReadonlyArray<Note>) => Effect.Effect<A, E, R>,
) =>
  Effect.suspend(() => {
    const turn = crypto.randomUUID();
    return Effect.gen(function* () {
      yield* self.send({ _tag: 'Asked', turn });
      const held = yield* self.until(
        ({ state, model }) =>
          state._tag === 'Failed' ||
          (state._tag === 'Open' && model.turns[0] === turn),
      );
      return yield* write(yield* notesIn(held));
    }).pipe(Effect.ensuring(self.send({ _tag: 'Finished', turn })));
  });

const wrote = (self: Asker, stored: Stored) =>
  Effect.as(self.send({ _tag: 'Wrote', note: noteOf(stored) }), noteOf(stored));

const rewrite = (self: Asker, note: Note, patch: Partial<Note>) =>
  Effect.gen(function* () {
    const at = yield* Clock.currentTimeMillis;
    const stored = yield* Effect.orDie(
      notesTable.notes.getAndUpdate(
        { shelf: SHELF, id: note.id },
        { ...patch, version: note.version + 1, updatedAt: at },
      ),
    );
    return yield* wrote(self, stored);
  });

const change = (
  self: Asker,
  id: string,
  patch: (note: Note) => Partial<Note>,
) =>
  inTurn(self, (notes) =>
    Effect.flatMap(found(notes, id), (note) =>
      rewrite(self, note, patch(note)),
    ),
  );

export const operations = {
  watch: (self) =>
    self.changes.pipe(
      Stream.filter(isRead),
      Stream.mapEffect(notesIn),
      Stream.changes,
    ),
  list: (self) =>
    Effect.map(opened(self), (notes) => ({
      notes: notes.map(({ id, title, pinned, updatedAt }) => ({
        id,
        title,
        pinned,
        updatedAt,
      })),
    })),
  read: (self, { id }) =>
    Effect.flatMap(opened(self), (notes) => found(notes, id)),
  create: (self, { title, body = '' }) =>
    inTurn(self, () =>
      Effect.gen(function* () {
        const at = yield* Clock.currentTimeMillis;
        const stored = yield* Effect.orDie(
          notesTable.notes.insert({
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
        return yield* wrote(self, stored);
      }),
    ),
  save: (self, { id, title, body, version }) =>
    inTurn(self, (notes) =>
      Effect.gen(function* () {
        const note = yield* found(notes, id);
        if (note.version !== version) return yield* new NoteChanged({ note });
        return yield* rewrite(self, note, { title, body });
      }),
    ),
  append: (self, { id, text }) =>
    change(self, id, ({ body }) => ({
      body: body === '' ? text : `${body}\n${text}`,
    })),
  pin: (self, { id, pinned }) => change(self, id, () => ({ pinned })),
  remove: (self, { id }) =>
    inTurn(self, (notes) =>
      Effect.gen(function* () {
        yield* found(notes, id);
        yield* Effect.orDie(notesTable.notes.delete({ shelf: SHELF, id }));
        yield* self.send({ _tag: 'Removed', id });
      }),
    ),
} satisfies OperationsOf<typeof NotesShape>;
