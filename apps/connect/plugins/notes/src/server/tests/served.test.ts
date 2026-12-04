import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Effect, type Scope, Stream } from 'effect';
import { afterEach, describe, expect, it } from 'vitest';
import { clientAt, mcpAt, serving } from '@kestack/connect-plugin/testing/node';
import { NotesApi } from '../../contract/index.ts';
import server from '../index.ts';

const folders: Array<string> = [];
afterEach(() => {
  for (const folder of folders.splice(0))
    rmSync(folder, { recursive: true, force: true });
});

const dataFolder = () => {
  const data = mkdtempSync(join(tmpdir(), 'notes-'));
  folders.push(data);
  return data;
};

const live = <A, E>(effect: Effect.Effect<A, E, Scope.Scope>) =>
  Effect.runPromise(Effect.scoped(effect));

describe('the notes Plugin Server on its address', () => {
  it('offers its four tools over MCP, on the same notes as its API', () =>
    live(
      Effect.gen(function* () {
        const { at } = yield* serving(server, dataFolder());
        const call = yield* Effect.promise(() => mcpAt(at));
        const tools = yield* Effect.promise(() => call('tools/list', {}));
        expect(
          tools.tools.map(({ name }: { name: string }) => name).sort(),
        ).toEqual(['append_to_note', 'list_notes', 'read_note', 'write_note']);
        const written = yield* Effect.promise(() =>
          call('tools/call', {
            name: 'write_note',
            arguments: { title: 'Log', body: 'first' },
          }),
        );
        const { id } = written.structuredContent;
        yield* Effect.promise(() =>
          call('tools/call', {
            name: 'append_to_note',
            arguments: { id, text: 'second' },
          }),
        );
        const read = yield* Effect.promise(() =>
          call('tools/call', { name: 'read_note', arguments: { id } }),
        );
        expect(read.structuredContent).toMatchObject({
          body: 'first\nsecond',
          version: 2,
        });
        const listed = yield* Effect.promise(() =>
          call('tools/call', { name: 'list_notes', arguments: {} }),
        );
        expect(listed.structuredContent.notes).toEqual([
          {
            id,
            title: 'Log',
            pinned: false,
            updatedAt: read.structuredContent.updatedAt,
          },
        ]);
        const missing = yield* Effect.promise(() =>
          call('tools/call', { name: 'read_note', arguments: { id: 'nope' } }),
        );
        expect(missing.isError).toBe(true);
        const notes = yield* clientAt(NotesApi, at);
        expect(yield* Stream.runHead(notes.Watch())).toMatchObject({
          _tag: 'Some',
          value: [{ id, body: 'first\nsecond' }],
        });
      }),
    ));

  it('keeps its notes in PLUGIN_DATA across a restart', async () => {
    const data = dataFolder();
    const kept = await live(
      Effect.gen(function* () {
        const { at } = yield* serving(server, data);
        const notes = yield* clientAt(NotesApi, at);
        const plan = yield* notes.Create({ title: 'Plan' });
        yield* notes
          .Create({ title: 'Gone soon' })
          .pipe(Effect.flatMap(({ id }) => notes.Remove({ id })));
        return yield* notes.Pin({ id: plan.id, pinned: true });
      }),
    );
    const after = await live(
      Effect.gen(function* () {
        const { at } = yield* serving(server, data);
        const notes = yield* clientAt(NotesApi, at);
        return yield* Stream.runHead(notes.Watch());
      }),
    );
    expect(after).toMatchObject({ _tag: 'Some', value: [kept] });
  });
});
