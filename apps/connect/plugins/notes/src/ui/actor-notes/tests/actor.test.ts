import { Effect, Layer, Stream } from 'effect';
import { RpcClient } from 'effect/rpc';
import { describe, expect, it } from 'vitest';
import type { AnyPluginServer } from '@kestack/connect-plugin';
import { Host, instanceApi } from '@kestack/connect-plugin/ui';
import { inTab } from '@kestack/connect-plugin/tab';
import { found, handle, mount, run } from '@kestack/connect-plugin/testing';
import { Memory } from '@kestack/std-toolkit/db/memory';
import { MemoryStore } from '@kestack/std-toolkit/replica/memory';
import { NotesApi, NotesPlugin } from '@kestack/connect-plugin-notes/api';
import notesServer from '../../../server/index.ts';
import { Notes, NotesShape } from '../index.ts';

const open = (database: string) =>
  Effect.gen(function* () {
    const protocol = yield* inTab(notesServer as unknown as AnyPluginServer, {
      database,
      table: (source) => Memory.bind(source).layer,
    }).pipe(Effect.orDie);
    const asked: Array<string> = [];
    const host = Layer.succeed(
      Host,
      Host.of({
        state: Stream.never,
        toast: (text) => Effect.sync(() => void asked.push(`toast ${text}`)),
        confirm: ({ title }) =>
          Effect.sync(() => {
            asked.push(`confirm ${title}`);
            return true;
          }),
        copy: (text) => Effect.sync(() => void asked.push(`copy ${text}`)),
        open: () => Effect.void,
      }),
    );
    const mounted = yield* mount(
      { name: 'notes', page: NotesShape, live: Notes },
      {
        layer: Layer.mergeAll(
          instanceApi(NotesPlugin, protocol),
          host,
          MemoryStore.make(),
        ),
      },
    );
    const other = yield* RpcClient.make(NotesApi).pipe(
      Effect.provideContext(yield* Layer.build(protocol)),
    );
    mounted.go();
    const root = yield* handle(() => mounted.page());
    yield* root.until(({ data }: any) => data.notes.value?._tag === 'Listed');
    return { ...mounted, root, other, asked };
  });

const editorOf = (root: any) =>
  Effect.tap(
    handle(() => root.children.editor[0]),
    (editor) => editor.until(({ props }: any) => props.note !== null),
  );

const titlesOf = (root: any) =>
  root.data.notes.value.notes.map(({ title }: { title: string }) => title);

describe('notes', () => {
  it(
    'makes a note, opens it, and saves what is typed a moment later',
    () =>
      run(
        Effect.gen(function* () {
          const { root } = yield* open('notes-make');
          const list = yield* handle(() => root.children.list);
          list.send({ _tag: 'CreateAsked' });
          yield* root.until(
            ({ props }: any) => props.route.page?._tag === 'Note',
          );
          const editor = yield* editorOf(root);
          editor.send({ _tag: 'TitleTyped', title: 'Plan' });
          editor.send({ _tag: 'BodyTyped', body: '- ship' });
          expect(editor.model.saving._tag).toBe('Saved');
          const saved = yield* editor.until(
            ({ model }: any) => !model.dirty && model.base === 2,
          );
          expect(saved.model.saving._tag).toBe('Saved');
          yield* root.until((now: any) => titlesOf(now).includes('Plan'));
        }),
      ),
    10_000,
  );

  it(
    'keeps a note it left until its last change is saved',
    () =>
      run(
        Effect.gen(function* () {
          const mounted = yield* open('notes-leave');
          const made = yield* mounted.other.Create({ title: 'Draft' });
          mounted.go({ _tag: 'Note', id: made.id });
          const editor = yield* editorOf(mounted.root);
          editor.send({ _tag: 'TitleTyped', title: 'Draft, done' });
          expect(mounted.root.model.kept).toEqual([made.id]);
          mounted.go();
          yield* mounted.root.until(
            (now: any) =>
              titlesOf(now).includes('Draft, done') &&
              now.model.kept.length === 0,
          );
          expect(mounted.root.children.editor).toHaveLength(0);
        }),
      ),
    10_000,
  );

  it(
    'keeps mine over another device’s save, once asked',
    () =>
      run(
        Effect.gen(function* () {
          const mounted = yield* open('notes-changed');
          const made = yield* mounted.other.Create({ title: 'Plan' });
          mounted.go({ _tag: 'Note', id: made.id });
          const editor = yield* editorOf(mounted.root);
          editor.send({ _tag: 'BodyTyped', body: 'mine' });
          yield* mounted.other.Save({
            id: made.id,
            title: 'Plan',
            body: 'theirs',
            version: 1,
          });
          const changed = yield* editor.until(
            ({ model }: any) => model.saving._tag === 'Changed',
          );
          expect(changed.model.saving.theirs.body).toBe('theirs');
          editor.send({ _tag: 'MineKept' });
          yield* editor.until(
            ({ model }: any) => !model.dirty && model.base === 3,
          );
          const now = yield* mounted.root.until(
            (root: any) => root.data.notes.value.notes[0]?.version === 3,
          );
          expect(now.data.notes.value.notes[0].body).toBe('mine');
        }),
      ),
    10_000,
  );

  it('pins a note even when the list is opened straight after', () =>
    run(
      Effect.gen(function* () {
        const mounted = yield* open('notes-pin');
        const made = yield* mounted.other.Create({ title: 'Plan' });
        mounted.go({ _tag: 'Note', id: made.id });
        const editor = yield* editorOf(mounted.root);
        editor.send({ _tag: 'PinAsked' });
        editor.send({ _tag: 'BackAsked' });
        yield* mounted.root.until(
          ({ props, data }: any) =>
            props.route.page === undefined &&
            data.notes.value.notes[0]?.pinned === true,
        );
      }),
    ));

  it('copies a note, and deletes it once the App’s dialog is confirmed', () =>
    run(
      Effect.gen(function* () {
        const mounted = yield* open('notes-delete');
        const made = yield* mounted.other.Create({ title: '' });
        mounted.go({ _tag: 'Note', id: made.id });
        const editor = yield* editorOf(mounted.root);
        editor.send({ _tag: 'CopyAsked' });
        yield* found(() => mounted.asked.includes('toast Copied the note'));
        editor.send({ _tag: 'DeleteAsked' });
        yield* mounted.root.until(
          ({ props, data }: any) =>
            props.route.page === undefined &&
            data.notes.value.notes.length === 0,
        );
        expect(mounted.asked).toEqual([
          'copy ',
          'toast Copied the note',
          'confirm Delete “Untitled”?',
        ]);
      }),
    ));
});
