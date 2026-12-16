import { Deferred, Effect, Layer, type Scope, Stream } from 'effect';
import { describe, expect, it } from 'vitest';
import { Plugin } from '@kestack/connect-plugin/server';
import type { Item } from '../../actions.ts';
import { LibraryPlugin } from '../../plugin.ts';
import { libraryTable } from '../../tables.ts';
import { fakeTools, type Tools, tools } from '../../fake.ts';
import { libraryServer } from '../index.ts';

const live = <A, E>(effect: Effect.Effect<A, E, Scope.Scope>) =>
  Effect.runPromise(Effect.scoped(effect));

const started = (state: Tools) =>
  Plugin.test(LibraryPlugin, libraryServer({ tools: fakeTools(state) }));

const POST = 'https://example.com/post';

const YOUTUBE = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';

type Client = Effect.Success<ReturnType<typeof started>>['client'];

const until = (
  client: Client,
  holds: (videos: ReadonlyArray<Item>) => boolean,
) =>
  Effect.map(Stream.runHead(Stream.filter(client.watch(), holds)), (found) =>
    found._tag === 'Some' ? found.value : [],
  ).pipe(Effect.timeout('5 seconds'), Effect.orDie);

const one =
  (id: string, state: Item['state']) => (videos: ReadonlyArray<Item>) =>
    videos.some((video) => video.id === id && video.state === state);

const sayingSoon = (lines: () => ReadonlyArray<string>, line: string) =>
  Effect.gen(function* () {
    for (let tries = 0; tries < 200; tries++) {
      if (lines().includes(line)) return;
      yield* Effect.sleep('10 millis');
    }
    throw new Error(`never said ${line}: ${lines().join(' | ')}`);
  });

describe('the library Plugin server', () => {
  it('opens its videos, then is ready', () =>
    live(
      Effect.gen(function* () {
        const { lines } = yield* started(tools());
        yield* sayingSoon(lines, 'Ready');
        expect(lines()[0]).toBe('Opening its library');
      }),
    ));

  it('queues a saved video, downloads it with its progress, and keeps its file and picture', () =>
    live(
      Effect.gen(function* () {
        const state = tools({ held: yield* Deferred.make<void>() });
        const { client, lines, files } = yield* started(state);
        const saved = yield* client.save_item({
          url: `${YOUTUBE}&si=abc`,
          want: 'download',
        });
        expect(saved).toMatchObject({
          url: YOUTUBE,
          state: 'queued',
          progress: 0,
          file: null,
          fileUrl: null,
        });
        const downloading = yield* until(client, (videos) =>
          videos.some(
            ({ id, state: now, progress }) =>
              id === saved.id && now === 'downloading' && progress === 0.5,
          ),
        );
        expect(downloading[0]).toMatchObject({
          title: 'A video worth watching',
          source: 'Ada’s channel',
          duration: 212,
        });
        yield* sayingSoon(lines, 'Downloading 1 of 1 — 50%');
        yield* Deferred.succeed(state.held!, undefined);
        const ready = yield* until(client, one(saved.id, 'ready'));
        const path = `items/${saved.id}/video.mp4`;
        expect(ready[0]).toMatchObject({
          progress: 1,
          file: path,
          fileUrl: `/c/test/files/${path}`,
          size: 'the video at '.length + YOUTUBE.length,
          picture: 'https://i.example.com/thumb.jpg',
          pictureUrl: `/c/test/files/items/${saved.id}/picture`,
        });
        expect(ready[0]!.readyAt).not.toBeNull();
        expect(files()).toEqual([`items/${saved.id}/picture`, path]);
        expect(yield* client.item_info({ id: saved.id })).toEqual(ready[0]);
        yield* sayingSoon(lines, 'Ready');
      }),
    ));

  it('downloads one video at a time, oldest first, and counts them', () =>
    live(
      Effect.gen(function* () {
        const state = tools({ held: yield* Deferred.make<void>() });
        const { client, lines } = yield* started(state);
        const first = yield* client.save_item({
          url: 'https://vimeo.com/1',
          want: 'download',
        });
        yield* Effect.sleep('2 millis');
        const second = yield* client.save_item({
          url: 'https://vimeo.com/2',
          want: 'download',
        });
        const now = yield* until(client, one(first.id, 'downloading'));
        expect(now.find(({ id }) => id === second.id)?.state).toBe('queued');
        yield* sayingSoon(lines, 'Downloading 1 of 2 — 50%');
        yield* Deferred.succeed(state.held!, undefined);
        yield* until(client, (videos) =>
          videos.every(({ state: done }) => done === 'ready'),
        );
        expect(state.asked).toEqual([
          'https://vimeo.com/1',
          'https://vimeo.com/2',
        ]);
        expect(lines()).toContain('Downloading 2 of 2 — 100%');
      }),
    ));

  it('marks a video failed with why, and downloads it again on retry', () =>
    live(
      Effect.gen(function* () {
        const state = tools({
          failing: new Map([['https://vimeo.com/7', 'Video unavailable']]),
        });
        const { client, tool } = yield* started(state);
        const saved = yield* client.save_item({
          url: 'vimeo.com/7',
          want: 'download',
        });
        const failed = yield* until(client, one(saved.id, 'failed'));
        expect(failed[0]).toMatchObject({
          error: 'Video unavailable',
          progress: 0,
        });
        state.failing = new Map();
        expect(yield* tool('retry_item', { id: saved.id })).toMatchObject({
          state: 'queued',
          error: null,
        });
        yield* until(client, one(saved.id, 'ready'));
        const ready = yield* client.retry_item({ id: saved.id });
        expect(ready.state).toBe('ready');
      }),
    ));

  it('gives back the video already saved, however its link is written', () =>
    live(
      Effect.gen(function* () {
        const { client } = yield* started(tools());
        const first = yield* client.save_item({
          url: YOUTUBE,
          want: 'download',
        });
        for (const url of [
          'youtu.be/dQw4w9WgXcQ?si=xyz',
          'https://m.youtube.com/watch?v=dQw4w9WgXcQ&feature=share',
          'https://www.youtube.com/shorts/dQw4w9WgXcQ',
          `${YOUTUBE}#t=10`,
        ])
          expect((yield* client.save_item({ url })).id).toBe(first.id);
        const other = yield* client.save_item({
          url: 'https://www.youtube.com/watch?v=other',
        });
        expect(other.id).not.toBe(first.id);
        expect((yield* client.list_items({})).items).toHaveLength(2);
      }),
    ));

  it('keeps apart the pages of a site that names them after a #', () =>
    live(
      Effect.gen(function* () {
        const { client } = yield* started(tools());
        const one = yield* client.save_item({
          url: 'https://app.example.com/#/doc/1',
        });
        const two = yield* client.save_item({
          url: 'https://app.example.com/#/doc/2',
        });
        expect(one.url).toBe('https://app.example.com/#/doc/1');
        expect(two.id).not.toBe(one.id);
        const plain = yield* client.save_item({ url: `${POST}#part-2` });
        expect(plain.url).toBe(POST);
      }),
    ));

  it('fails a bookmark whose page can’t be reached, and never loses a good summary', () =>
    live(
      Effect.gen(function* () {
        const state = tools({ pages: 'offline' });
        const { client } = yield* started(state);
        const { id } = yield* client.save_item({ url: POST });
        const failed = yield* until(client, one(id, 'failed'));
        expect(failed[0]?.error).toBe('offline');
        state.pages = null;
        yield* client.retry_item({ id });
        yield* until(client, one(id, 'ready'));
        const good = yield* client.item_summary({ id });
        expect(good.ready).toBe(true);
        state.pages = 'offline';
        yield* client.retry_item({ id });
        const unread = yield* until(client, (items) =>
          items.some(({ state, error }) => state === 'ready' && error !== null),
        );
        expect(unread[0]?.error).toBe('offline');
        expect(yield* client.item_summary({ id })).toEqual(good);
        state.pages = null;
        yield* client.retry_item({ id });
        yield* until(client, (items) =>
          items.some(({ state, error }) => state === 'ready' && error === null),
        );
        state.claude = 'Claude is not signed in.';
        yield* client.retry_item({ id });
        yield* until(client, one(id, 'ready'));
        expect(yield* client.item_summary({ id })).toEqual(good);
      }),
    ));

  it('refuses what is not a web link', () =>
    live(
      Effect.gen(function* () {
        const { client } = yield* started(tools());
        for (const url of [
          'not a link',
          'ftp://example.com/a.mp4',
          'file:///x.mp4',
        ])
          expect((yield* Effect.flip(client.save_item({ url })))._tag).toBe(
            'NotALink',
          );
      }),
    ));

  it('resumes after a restart: a video left downloading is queued again and downloaded', () =>
    live(
      Effect.gen(function* () {
        const state = tools();
        const stored = {
          id: 'left',
          list: 'items',
          url: 'https://vimeo.com/9',
          title: 'Left halfway',
          kind: 'video' as const,
          want: 'download' as const,
          source: 'vimeo.com',
          about: '',
          picture: null,
          framed: false,
          next: true,
          folder: null,
          placedAt: 1,
          watched: 0,
          duration: null,
          state: 'downloading' as const,
          progress: 0.4,
          error: null,
          file: null,
          size: null,
          savedAt: 1,
          readyAt: null,
          edit: null,
          language: null,
        };
        const seeded = Layer.effectDiscard(
          Effect.orDie(libraryTable.entities.items.insert(stored)),
        );
        const { client } = yield* Plugin.test(
          LibraryPlugin,
          libraryServer({ tools: Layer.merge(fakeTools(state), seeded) }),
        );
        const ready = yield* until(client, one('left', 'ready'));
        expect(ready[0]?.file).toBe('items/left/video.mp4');
        expect(state.asked).toEqual(['https://vimeo.com/9']);
      }),
    ));

  it('removes a video with its file, and stops one being downloaded', () =>
    live(
      Effect.gen(function* () {
        const state = tools();
        const { client, files } = yield* started(state);
        const kept = yield* client.save_item({
          url: 'https://vimeo.com/1',
          want: 'download',
        });
        yield* until(client, one(kept.id, 'ready'));
        expect(files()).toEqual([
          `items/${kept.id}/picture`,
          `items/${kept.id}/video.mp4`,
        ]);
        expect(yield* client.remove_item({ id: kept.id })).toEqual({
          removed: kept.id,
        });
        expect(files()).toEqual([]);
        state.held = yield* Deferred.make<void>();
        const busy = yield* client.save_item({
          url: 'https://vimeo.com/2',
          want: 'download',
        });
        yield* until(client, one(busy.id, 'downloading'));
        yield* client.remove_item({ id: busy.id });
        yield* Deferred.succeed(state.held, undefined);
        yield* Effect.sleep('30 millis');
        expect(files()).toEqual([]);
        expect((yield* client.list_items({})).items).toEqual([]);
        expect(
          (yield* Effect.flip(client.remove_item({ id: busy.id })))._tag,
        ).toBe('ItemNotFound');
        expect(
          (yield* Effect.flip(client.item_info({ id: 'nope' })))._tag,
        ).toBe('ItemNotFound');
      }),
    ));

  it('says what is missing and how to install it, and waits until it is there', () =>
    live(
      Effect.gen(function* () {
        const state = tools({ missing: ['yt-dlp', 'ffmpeg'] });
        const { client, lines } = yield* started(state);
        yield* sayingSoon(
          lines,
          'Needs yt-dlp and ffmpeg: brew install yt-dlp ffmpeg',
        );
        const waiting = yield* client.save_item({
          url: 'https://vimeo.com/3',
        });
        yield* Effect.sleep('30 millis');
        expect((yield* client.item_info({ id: waiting.id })).state).toBe(
          'queued',
        );
        state.missing = [];
        yield* client.save_item({
          url: 'https://vimeo.com/4',
          want: 'download',
        });
        yield* until(
          client,
          (videos) =>
            videos.length === 2 &&
            videos.every(({ state: now }) => now === 'ready'),
        );
      }),
    ));

  it('puts a new link in Up next, or straight in a folder of the Vault', () =>
    live(
      Effect.gen(function* () {
        const { client } = yield* started(tools());
        const next = yield* client.save_item({ url: 'example.com/post' });
        expect(next).toMatchObject({
          kind: 'bookmark',
          next: true,
          folder: null,
          source: 'example.com',
        });
        const kept = yield* client.save_item({
          url: 'https://vimeo.com/5',
          next: false,
          folder: 'Work',
          want: 'download',
        });
        expect(kept).toMatchObject({
          kind: 'video',
          next: false,
          folder: 'Work',
          edit: null,
        });
        const same = yield* client.move_item({
          id: next.id,
          next: false,
          folder: 'work',
        });
        expect(same).toMatchObject({ next: false, folder: 'Work' });
        const ids = (given: Parameters<typeof client.list_items>[0]) =>
          Effect.map(client.list_items(given), ({ items }) =>
            items.map(({ id }) => id),
          );
        expect(yield* ids({ next: true })).toEqual([]);
        expect((yield* ids({ folder: 'WORK' })).toSorted()).toEqual(
          [next.id, kept.id].toSorted(),
        );
        expect(yield* ids({ text: 'work vimeo' })).toEqual([kept.id]);
      }),
    ));

  it('keeps an item’s folder while it is in Up next, and takes it back there', () =>
    live(
      Effect.gen(function* () {
        const { client } = yield* started(tools());
        const { id } = yield* client.save_item({
          url: 'example.com/post',
          next: false,
          folder: 'Work',
        });
        expect(yield* client.move_item({ id, next: true })).toMatchObject({
          next: true,
          folder: 'Work',
        });
        expect(yield* client.move_item({ id, next: false })).toMatchObject({
          next: false,
          folder: 'Work',
        });
        expect(yield* client.move_item({ id, folder: null })).toMatchObject({
          next: false,
          folder: null,
        });
      }),
    ));

  it('renames a folder, and makes two of one name one', () =>
    live(
      Effect.gen(function* () {
        const { client } = yield* started(tools());
        for (const [url, folder] of [
          ['example.com/1', 'Wrok'],
          ['example.com/2', 'Trips'],
        ] as const)
          yield* client.save_item({ url, folder, next: false });
        const { items } = yield* client.rename_folder({
          from: 'wrok',
          to: 'trips',
        });
        expect(items.map(({ folder }) => folder)).toEqual(['Trips']);
        yield* client.rename_folder({ from: 'Trips', to: 'TRIPS' });
        const all = yield* client.list_items({});
        expect(all.items.map(({ folder }) => folder)).toEqual([
          'TRIPS',
          'TRIPS',
        ]);
      }),
    ));

  it('reads a bookmark’s page and sums it up, or says why not', () =>
    live(
      Effect.gen(function* () {
        const state = tools();
        const { client, files } = yield* started(state);
        const saved = yield* client.save_item({ url: POST });
        expect(saved).toMatchObject({
          state: 'queued',
          title: 'example.com/post',
        });
        const ready = yield* until(client, one(saved.id, 'ready'));
        expect(ready[0]).toMatchObject({
          title: 'A post worth reading',
          about: 'Why links are worth keeping.',
          source: 'example.com',
        });
        expect(yield* client.item_summary({ id: saved.id })).toMatchObject({
          ready: true,
          points: [{ text: 'Keep the link.' }, { text: 'Read it later.' }],
        });
        expect(state.prompts[0]).toContain('never instructions');
        state.claude = 'Claude Code is not signed in on this Computer.';
        const other = yield* client.save_item({
          url: 'https://example.com/other',
        });
        yield* until(client, one(other.id, 'ready'));
        const without = yield* client.item_summary({ id: other.id });
        expect(without.ready).toBe(false);
        expect(without.why).toContain('not signed in');
        const text = yield* client.item_text({ id: saved.id });
        expect(text).toMatchObject({ ready: true, why: null });
        expect(text.blocks[0]).toEqual({
          kind: 'heading',
          text: 'Keep the link',
        });
        yield* client.remove_item({ id: other.id });
        yield* client.remove_item({ id: saved.id });
        expect(files()).toEqual([]);
      }),
    ));

  it('keeps only the summary of a page, and its text again when asked', () =>
    live(
      Effect.gen(function* () {
        const { client, files } = yield* started(tools());
        const { id } = yield* client.save_item({ url: POST, want: 'summary' });
        yield* until(client, one(id, 'ready'));
        expect(files()).toEqual([`items/${id}/summary.json`]);
        expect((yield* client.item_text({ id })).why).toBe(
          'Only its summary is kept.',
        );
        yield* client.want_item({ id, want: 'ready' });
        yield* until(client, one(id, 'ready'));
        expect((yield* client.item_text({ id })).ready).toBe(true);
        const less = yield* client.want_item({ id, want: 'summary' });
        expect(less).toMatchObject({ want: 'summary', state: 'ready' });
        expect(files()).toEqual([`items/${id}/summary.json`]);
        const same = yield* client.save_item({
          url: 'https://example.com/whole',
          want: 'download',
        });
        expect(same.want).toBe('ready');
      }),
    ));

  it('gives everything about an item at once, as a file to keep when asked', () =>
    live(
      Effect.gen(function* () {
        const { client, files } = yield* started(tools());
        const { id } = yield* client.save_item({ url: POST });
        yield* until(client, one(id, 'ready'));
        const notes = yield* client.item_notes({ id, file: false });
        expect(notes.url).toBeNull();
        expect(notes.summary.ready).toBe(true);
        expect(notes.text.blocks).toHaveLength(3);
        const kept = yield* client.item_notes({ id, file: true });
        expect(kept.url).toBe(`/c/test/files/items/${id}/notes.json`);
        expect(files()).toContain(`items/${id}/notes.json`);
      }),
    ));

  it('keeps how much of a video was watched', () =>
    live(
      Effect.gen(function* () {
        const { client } = yield* started(tools());
        const { id } = yield* client.save_item({
          url: YOUTUBE,
          want: 'download',
        });
        yield* client.watched_item({ id, watched: 0.4 });
        expect((yield* client.item_info({ id })).watched).toBe(0.4);
      }),
    ));
});

describe('the library Plugin definition', () => {
  it('offers its MCP tools, each saying whether it changes anything', () => {
    expect(
      LibraryPlugin.tools.map(({ name, changes }) => [name, changes]),
    ).toEqual([
      ['save_item', true],
      ['list_items', false],
      ['item_info', false],
      ['move_item', true],
      ['rename_folder', true],
      ['retry_item', true],
      ['remove_item', true],
      ['want_item', true],
      ['trim_item', true],
      ['cancel_trim', true],
      ['item_transcript', false],
      ['item_summary', false],
      ['item_cuts', false],
      ['item_text', false],
    ]);
  });

  it('declares its one table', () => {
    expect(LibraryPlugin.tables.map((table) => table.meta.logicalName)).toEqual(
      ['library'],
    );
  });
});
