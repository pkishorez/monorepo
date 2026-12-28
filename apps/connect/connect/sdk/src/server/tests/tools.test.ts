import { Effect } from 'effect';
import type { Scope } from 'effect';
import { expect, it } from 'vitest';
import { openAppServer } from '../../fake/index.ts';
import { notesServer } from '../../tests/notes.ts';

const run = <A, E>(test: Effect.Effect<A, E, Scope.Scope>) =>
  Effect.runPromise(Effect.scoped(test).pipe(Effect.timeout('5 seconds')));

it('offers what a contract describes, says what each does, and keeps the rest private', () =>
  run(
    Effect.gen(function* () {
      const { tools } = yield* openAppServer(notesServer);
      expect(
        tools.map(({ name, annotations, inputSchema }) => [
          name,
          annotations?.readOnlyHint
            ? 'reads'
            : annotations?.destructiveHint
              ? 'deletes'
              : 'changes',
          inputSchema['required'] ?? [],
        ]),
      ).toEqual([
        ['list_notes', 'reads', []],
        ['read_longest', 'reads', ['atLeast']],
        ['read_count', 'reads', []],
        ['add_note', 'changes', ['text']],
        ['delete_note', 'deletes', ['noteId']],
        ['wait_for_ever', 'changes', []],
      ]);
    }),
  ));

it('answers with the handlers of the UI, and says why it refuses', () =>
  run(
    Effect.gen(function* () {
      const { askTool } = yield* openAppServer(notesServer);
      const added = yield* askTool('add_note', { text: 'Buy milk' });
      expect(added.structuredContent).toEqual({
        noteId: expect.stringMatching(/^[0-9a-f-]{36}$/),
        book: 'one',
        text: 'Buy milk',
      });
      expect(
        (yield* askTool('read_longest', { atLeast: 2 })).structuredContent,
      ).toEqual({ text: 'Buy milk' });
      expect((yield* askTool('read_count')).structuredContent).toEqual({
        notes: 1,
      });
      const refused = yield* askTool('read_longest', { atLeast: 20 });
      expect(refused).toMatchObject({
        isError: true,
        content: [{ text: 'No note is that long' }],
      });
    }),
  ));

it('lists the last changed first, a page at a time, without what was deleted', () =>
  run(
    Effect.gen(function* () {
      const { askTool } = yield* openAppServer(notesServer);
      for (let at = 0; at < 53; at++)
        yield* askTool('add_note', { noteId: `${at}`, text: `${at}` });
      yield* askTool('delete_note', { noteId: '52' });
      const first = (yield* askTool('list_notes')).structuredContent as {
        readonly rows: ReadonlyArray<{ readonly text: string }>;
      };
      expect(first).toMatchObject({ total: 52, rows: { 0: { text: '51' } } });
      expect(first.rows).toHaveLength(50);
      expect(
        (yield* askTool('list_notes', { skip: 50 })).structuredContent,
      ).toMatchObject({ rows: [{ text: '1' }, { text: '0' }] });
    }),
  ));
