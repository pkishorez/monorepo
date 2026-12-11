import { Effect, Fiber, type Scope, Stream } from 'effect';
import { describe, expect, it } from 'vitest';
import { Plugin } from '@kestack/connect-plugin/server';
import { BookmarksPlugin } from '../plugin.ts';
import { bookmarksServer, cleanLink, isVideoLink } from '../server.ts';
import { fakeMeta, heldMeta } from './meta.ts';

const live = <A, E>(effect: Effect.Effect<A, E, Scope.Scope>) =>
  Effect.runPromise(Effect.scoped(effect));

const tested = Plugin.test(BookmarksPlugin, bookmarksServer(fakeMeta()));

const settled = <A>(
  watch: Stream.Stream<ReadonlyArray<A>, unknown>,
  done: (bookmarks: ReadonlyArray<A>) => boolean,
) => Stream.runHead(Stream.filter(watch, done));

describe('the bookmarks Plugin server', () => {
  it('tells Connect it is opening its bookmarks', () =>
    live(
      Effect.gen(function* () {
        const { lines } = yield* tested;
        expect(lines()).toEqual(['Opening its bookmarks']);
      }),
    ));

  it('saves a link at once, unread, and fills in its page a moment later', () =>
    live(
      Effect.gen(function* () {
        const held = yield* heldMeta;
        const { client } = yield* Plugin.test(
          BookmarksPlugin,
          bookmarksServer(held.layer),
        );
        const saved = yield* client.save_bookmark({
          url: 'example.com/post#top',
          tags: ['Reading', 'reading', 'web'],
        });
        expect(saved).toMatchObject({
          url: 'https://example.com/post',
          title: 'example.com/post',
          site: 'example.com',
          tags: ['reading', 'web'],
          read: false,
          video: false,
          metaFetchedAt: null,
        });
        yield* held.release;
        const filled = yield* settled(client.watch(), (bookmarks) =>
          bookmarks.every(({ metaFetchedAt }) => metaFetchedAt !== null),
        );
        expect(filled._tag === 'Some' && filled.value[0]).toMatchObject({
          id: saved.id,
          title: 'A post worth reading',
          description: 'Why links are worth keeping.',
          icon: 'https://example.com/favicon.ico',
        });
      }),
    ));

  it('keeps the link it guessed when the page tells nothing', () =>
    live(
      Effect.gen(function* () {
        const { client } = yield* tested;
        const saved = yield* client.save_bookmark({
          url: 'https://quiet.example.org/',
        });
        const filled = yield* settled(client.watch(), (bookmarks) =>
          bookmarks.every(({ metaFetchedAt }) => metaFetchedAt !== null),
        );
        expect(filled._tag === 'Some' && filled.value[0]).toMatchObject({
          id: saved.id,
          title: 'quiet.example.org',
          description: '',
          icon: null,
        });
      }),
    ));

  it('gives back the link already saved, however it is written', () =>
    live(
      Effect.gen(function* () {
        const { client } = yield* tested;
        const first = yield* client.save_bookmark({
          url: 'https://example.com/post',
        });
        for (const url of [
          'example.com/post',
          'http://www.example.com/post/',
          'https://EXAMPLE.com/post?utm_source=feed#comments',
        ])
          expect((yield* client.save_bookmark({ url })).id).toBe(first.id);
        expect((yield* client.list_bookmarks({})).bookmarks).toHaveLength(1);
      }),
    ));

  it('refuses what is not a web link', () =>
    live(
      Effect.gen(function* () {
        const { client, tool } = yield* tested;
        for (const url of [
          'not a link',
          'ftp://example.com/x',
          'javascript:alert(1)',
          'hello',
        ])
          expect((yield* Effect.flip(client.save_bookmark({ url })))._tag).toBe(
            'NotALink',
          );
        expect(
          (yield* Effect.exit(tool('save_bookmark', { url: '   ' })))._tag,
        ).toBe('Failure');
      }),
    ));

  it('lists the newest first, the unread ones, and the ones with a tag', () =>
    live(
      Effect.gen(function* () {
        const { client } = yield* tested;
        const first = yield* client.save_bookmark({
          url: 'https://a.example.com',
          tags: ['Cooking'],
        });
        yield* Effect.sleep('2 millis');
        yield* client.save_bookmark({
          url: 'https://b.example.com',
          tags: ['travel'],
        });
        yield* client.set_read({ id: first.id, read: true });
        const sites = (found: {
          readonly bookmarks: ReadonlyArray<{ readonly site: string }>;
        }) => found.bookmarks.map(({ site }) => site);
        expect(sites(yield* client.list_bookmarks({}))).toEqual([
          'b.example.com',
          'a.example.com',
        ]);
        expect(sites(yield* client.list_bookmarks({ unread: true }))).toEqual([
          'b.example.com',
        ]);
        expect(sites(yield* client.list_bookmarks({ tag: 'COOKING' }))).toEqual(
          ['a.example.com'],
        );
      }),
    ));

  it('searches titles, descriptions, links and tags for every word', () =>
    live(
      Effect.gen(function* () {
        const { client, tool } = yield* tested;
        yield* client.save_bookmark({ url: 'https://example.com/post' });
        yield* client.save_bookmark({
          url: 'https://other.example.net/x',
          tags: ['recipes'],
        });
        yield* settled(client.watch(), (bookmarks) =>
          bookmarks.every(({ metaFetchedAt }) => metaFetchedAt !== null),
        );
        const titles = (text: string) =>
          Effect.map(client.search_bookmarks({ text }), ({ bookmarks }) =>
            bookmarks.map(({ site }) => site),
          );
        expect(yield* titles('worth READING')).toEqual(['example.com']);
        expect(yield* titles('keeping')).toEqual(['example.com']);
        expect(yield* titles('recipes')).toEqual(['other.example.net']);
        expect(yield* titles('example')).toHaveLength(2);
        expect(yield* titles('worth recipes')).toEqual([]);
        expect(
          yield* tool('search_bookmarks', { text: 'recipes' }),
        ).toMatchObject({
          bookmarks: [{ site: 'other.example.net' }],
        });
      }),
    ));

  it('marks read, sets tags and removes, and says when a bookmark is gone', () =>
    live(
      Effect.gen(function* () {
        const { client } = yield* tested;
        const saved = yield* client.save_bookmark({
          url: 'https://example.com/post',
        });
        expect(
          (yield* client.set_read({ id: saved.id, read: true })).read,
        ).toBe(true);
        expect(
          (yield* client.set_read({ id: saved.id, read: false })).read,
        ).toBe(false);
        expect(
          (yield* client.set_tags({ id: saved.id, tags: ['B', 'a', 'b'] }))
            .tags,
        ).toEqual(['b', 'a']);
        expect(
          (yield* client.set_tags({ id: saved.id, tags: [] })).tags,
        ).toEqual([]);
        expect(yield* client.remove_bookmark({ id: saved.id })).toEqual({
          removed: saved.id,
        });
        const missing = [
          Effect.flip(client.remove_bookmark({ id: saved.id })),
          Effect.flip(client.set_read({ id: saved.id, read: true })),
          Effect.flip(client.set_tags({ id: saved.id, tags: [] })),
        ];
        for (const gone of missing)
          expect((yield* gone)._tag).toBe('BookmarkNotFound');
      }),
    ));

  it('streams the list as it changes, a save through MCP included', () =>
    live(
      Effect.gen(function* () {
        const { client, tool } = yield* tested;
        const seen = yield* Effect.forkChild(
          Stream.runCollect(Stream.take(client.watch(), 2)),
        );
        yield* Effect.sleep('20 millis');
        yield* tool('save_bookmark', { url: 'https://youtu.be/dQw4w9WgXcQ' });
        const lists = Array.from(yield* Fiber.join(seen));
        expect(lists.map((list) => list.map(({ video }) => video))).toEqual([
          [],
          [true],
        ]);
      }),
    ));
});

describe('a link', () => {
  it.each([
    ['https://www.youtube.com/watch?v=dQw4w9WgXcQ', true],
    ['https://m.youtube.com/watch?v=dQw4w9WgXcQ&t=10', true],
    ['https://music.youtube.com/watch?v=dQw4w9WgXcQ', true],
    ['https://youtube.com/shorts/abc_123', true],
    ['https://www.youtube.com/live/abc-123', true],
    ['https://youtu.be/dQw4w9WgXcQ', true],
    ['https://vimeo.com/76979871', true],
    ['https://vimeo.com/channels/staffpicks/76979871', true],
    ['https://player.vimeo.com/video/76979871', true],
    ['https://cdn.example.com/clips/talk.MP4', true],
    ['https://cdn.example.com/clips/talk.webm?token=1', true],
    ['https://cdn.example.com/clips/talk.mov', true],
    ['https://stream.example.com/live/index.m3u8', true],
    ['https://www.youtube.com/', false],
    ['https://www.youtube.com/watch', false],
    ['https://www.youtube.com/@someone', false],
    ['https://youtu.be/', false],
    ['https://vimeo.com/about', false],
    ['https://example.com/mp4', false],
    ['https://example.com/post', false],
    ['not a link', false],
  ])('%s is a video: %s', (link, video) => {
    expect(isVideoLink(link)).toBe(video);
  });

  it.each([
    ['example.com', 'https://example.com/'],
    ['  https://example.com/a#b  ', 'https://example.com/a'],
    [
      'https://example.com/a?utm_source=x&id=2&fbclid=y',
      'https://example.com/a?id=2',
    ],
    ['http://localhost:3000/x', 'http://localhost:3000/x'],
    ['mailto:ada@example.com', null],
    ['ftp://example.com', null],
    ['nothing', null],
    ['two words', null],
  ])('%s is kept as %s', (given, kept) => {
    expect(cleanLink(given)).toBe(kept);
  });
});

describe('the bookmarks Plugin definition', () => {
  it('offers six MCP tools, each saying whether it changes anything', () => {
    expect(
      BookmarksPlugin.tools.map(({ name, changes }) => [name, changes]),
    ).toEqual([
      ['save_bookmark', true],
      ['list_bookmarks', false],
      ['search_bookmarks', false],
      ['set_read', true],
      ['set_tags', true],
      ['remove_bookmark', true],
    ]);
  });

  it('declares its one table', () => {
    expect(
      BookmarksPlugin.tables.map((table) => table.meta.logicalName),
    ).toEqual(['bookmarks']);
  });
});
