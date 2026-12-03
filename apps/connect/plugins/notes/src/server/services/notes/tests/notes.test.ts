import { Effect, Layer } from 'effect';
import { describe, expect, it } from 'vitest';
import { Memory } from '@kestack/std-toolkit/db/memory';
import { notesTable } from '../../../db/index.ts';
import { Notes, type NotesService } from '../contract/index.ts';
import { NotesReal } from '../real/index.ts';

const run = <A, E>(test: (notes: NotesService) => Effect.Effect<A, E>) =>
  Effect.runPromise(
    Effect.flatMap(Notes, test).pipe(
      Effect.provide(
        NotesReal.pipe(Layer.provide(Memory.bind(notesTable).layer)),
      ),
      Effect.scoped,
    ),
  );

describe('Notes', () => {
  it('lists pinned notes first, then the newest', () =>
    run((notes) =>
      Effect.gen(function* () {
        const plan = yield* notes.create('Plan');
        yield* Effect.sleep('2 millis');
        yield* notes.create('Groceries');
        yield* Effect.sleep('2 millis');
        yield* notes.create('Ideas');
        expect((yield* notes.list).map(({ title }) => title)).toEqual([
          'Ideas',
          'Groceries',
          'Plan',
        ]);
        yield* notes.pin(plan.id, true);
        expect((yield* notes.list).map(({ title }) => title)).toEqual([
          'Plan',
          'Ideas',
          'Groceries',
        ]);
      }),
    ));

  it('trims a new title, and appends on a new line', () =>
    run((notes) =>
      Effect.gen(function* () {
        const made = yield* notes.create('  Log ');
        expect(made.title).toBe('Log');
        yield* notes.append(made.id, 'first');
        const appended = yield* notes.append(made.id, 'second');
        expect(appended).toMatchObject({ body: 'first\nsecond', version: 3 });
        expect(yield* notes.read(made.id)).toEqual(appended);
      }),
    ));

  it('refuses a note it does not have, or one removed', () =>
    run((notes) =>
      Effect.gen(function* () {
        expect((yield* Effect.flip(notes.read('nope')))._tag).toBe(
          'NoteNotFound',
        );
        const made = yield* notes.create('Gone soon');
        yield* notes.remove(made.id);
        expect((yield* Effect.flip(notes.pin(made.id, true)))._tag).toBe(
          'NoteNotFound',
        );
        expect(yield* notes.list).toEqual([]);
      }),
    ));
});
