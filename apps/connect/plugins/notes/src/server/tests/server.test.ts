import { Effect, Fiber, Layer, type Scope, Stream } from 'effect';
import { RpcClient } from 'effect/rpc';
import { describe, expect, it } from 'vitest';
import { inTab } from '@kestack/connect-plugin/tab';
import { Memory } from '@kestack/std-toolkit/db/memory';
import { NotesApi } from '../../contract/index.ts';
import server from '../index.ts';

const live = <A, E>(effect: Effect.Effect<A, E, Scope.Scope>) =>
  Effect.runPromise(Effect.scoped(effect));

const notes = Effect.gen(function* () {
  const protocol = yield* inTab(server, {
    database: 'notes-test',
    table: (source) => Memory.bind(source).layer,
  });
  const context = yield* Layer.build(protocol);
  return yield* RpcClient.make(NotesApi).pipe(Effect.provideContext(context));
});

describe('the notes Plugin Server', () => {
  it('writes, saves and removes a note, each version one more', () =>
    live(
      Effect.gen(function* () {
        const api = yield* notes;
        const made = yield* api.Create({ title: 'Groceries' });
        expect(made).toMatchObject({
          title: 'Groceries',
          body: '',
          version: 1,
        });
        const saved = yield* api.Save({
          id: made.id,
          title: 'Groceries',
          body: '- milk',
          version: 1,
        });
        expect(saved).toMatchObject({ body: '- milk', version: 2 });
        yield* api.Remove({ id: made.id });
        const gone = yield* Effect.flip(api.Remove({ id: made.id }));
        expect(gone._tag).toBe('NoteNotFound');
      }),
    ));

  it('refuses a save over a version it did not start from, giving the note as it is now', () =>
    live(
      Effect.gen(function* () {
        const api = yield* notes;
        const made = yield* api.Create({ title: 'Plan' });
        yield* api.Save({
          id: made.id,
          title: 'Plan',
          body: 'mine',
          version: 1,
        });
        const refused = yield* Effect.flip(
          api.Save({ id: made.id, title: 'Plan', body: 'theirs', version: 1 }),
        );
        expect(refused._tag).toBe('NoteChanged');
        if (refused._tag === 'NoteChanged')
          expect(refused.note).toMatchObject({ body: 'mine', version: 2 });
      }),
    ));

  it('takes only one of two saves made at once from the same version', () =>
    live(
      Effect.gen(function* () {
        const api = yield* notes;
        const made = yield* api.Create({ title: 'Race' });
        const both = yield* Effect.all(
          ['phone', 'laptop'].map((body) =>
            Effect.result(
              api.Save({ id: made.id, title: 'Race', body, version: 1 }),
            ),
          ),
          { concurrency: 'unbounded' },
        );
        expect(both.map((saved) => saved._tag).sort()).toEqual([
          'Failure',
          'Success',
        ]);
      }),
    ));

  it('tells every watcher of each change, pinned notes first', () =>
    live(
      Effect.gen(function* () {
        const api = yield* notes;
        const seen = yield* api
          .Watch()
          .pipe(Stream.take(4), Stream.runCollect, Effect.forkScoped);
        yield* Effect.sleep('10 millis');
        const first = yield* api.Create({ title: 'First' });
        yield* api.Create({ title: 'Second' });
        yield* api.Pin({ id: first.id, pinned: true });
        const lists = yield* Fiber.join(seen);
        expect(lists.map((list) => list.map((note) => note.title))).toEqual([
          [],
          ['First'],
          ['Second', 'First'],
          ['First', 'Second'],
        ]);
      }),
    ));
});
