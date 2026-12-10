import { Effect, type Scope, Stream } from 'effect';
import { describe, expect, it } from 'vitest';
import { Plugin } from '../server/index.ts';
import { NotesPlugin, notesServer } from './fixture.ts';

const live = <A, E>(effect: Effect.Effect<A, E, Scope.Scope>) =>
  Effect.runPromise(Effect.scoped(effect));

const tested = Plugin.test(NotesPlugin, notesServer, { computer: 'mac' });

describe('Plugin.test', () => {
  it('answers each action, typed, with its error', () =>
    live(
      Effect.gen(function* () {
        const { client } = yield* tested;
        const note = yield* client.add_note({ text: 'hi' });
        expect(yield* client.get_note({ id: note.id })).toEqual(note);
        expect(yield* client.count()).toBe(1);
        const missing = yield* Effect.flip(client.get_note({ id: 'gone' }));
        expect(missing).toMatchObject({ _tag: 'Missing', id: 'gone' });
      }),
    ));

  it('streams', () =>
    live(
      Effect.gen(function* () {
        const { client } = yield* tested;
        expect(
          Array.from(yield* Stream.runCollect(client.ticks({ from: 4 }))),
        ).toEqual([4, 5, 6]);
      }),
    ));

  it('calls a tool as an agent would, an mcp one too', () =>
    live(
      Effect.gen(function* () {
        const { client, tool } = yield* tested;
        const note = yield* client.add_note({ text: 'hi' });
        expect(yield* tool('get_note', { id: note.id })).toEqual(note);
        expect(yield* tool('forget_all', {})).toEqual({ forgotten: 0 });
        expect('forget_all' in client).toBe(false);
      }),
    ));

  it('keeps the status lines and files the Plugin wrote', () =>
    live(
      Effect.gen(function* () {
        const { client, lines, files } = yield* tested;
        expect(lines()).toEqual(['Opening its notes']);
        expect(yield* client.keep_file({ path: 'a b/c.txt', text: 'hi' })).toBe(
          '/c/mac/files/a%20b/c.txt',
        );
        expect(files()).toEqual(['a b/c.txt']);
        const refused = yield* Effect.exit(
          client.keep_file({ path: '../out', text: 'x' }),
        );
        expect(refused._tag).toBe('Failure');
      }),
    ));

  it('refuses a table Plugin.define does not declare', () =>
    live(
      Effect.gen(function* () {
        const { client } = yield* tested;
        expect(yield* client.stray()).toContain('stray');
      }),
    ));

  it('tells a handler who called', () =>
    live(
      Effect.gen(function* () {
        const { client } = yield* tested;
        expect(yield* client.who()).toBe('You');
      }),
    ));
});
