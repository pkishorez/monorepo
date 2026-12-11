import { Deferred, Effect, Layer, type Scope, Stream } from 'effect';
import { describe, expect, it } from 'vitest';
import { Plugin } from '@kestack/connect-plugin/server';
import type { Video } from '../actions.ts';
import { VideoPlugin } from '../plugin.ts';
import { videoServer } from '../server/index.ts';
import { videosTable } from '../tables.ts';
import { fakeTools, type Tools, tools } from './fakes.ts';

const live = <A, E>(effect: Effect.Effect<A, E, Scope.Scope>) =>
  Effect.runPromise(Effect.scoped(effect));

const started = (state: Tools) =>
  Plugin.test(VideoPlugin, videoServer(fakeTools(state)));

const YOUTUBE = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';

type Client = Effect.Success<ReturnType<typeof started>>['client'];

const until = (
  client: Client,
  holds: (videos: ReadonlyArray<Video>) => boolean,
) =>
  Effect.map(Stream.runHead(Stream.filter(client.watch(), holds)), (found) =>
    found._tag === 'Some' ? found.value : [],
  ).pipe(Effect.timeout('5 seconds'), Effect.orDie);

const one =
  (id: string, state: Video['state']) => (videos: ReadonlyArray<Video>) =>
    videos.some((video) => video.id === id && video.state === state);

const sayingSoon = (lines: () => ReadonlyArray<string>, line: string) =>
  Effect.gen(function* () {
    for (let tries = 0; tries < 200; tries++) {
      if (lines().includes(line)) return;
      yield* Effect.sleep('10 millis');
    }
    throw new Error(`never said ${line}: ${lines().join(' | ')}`);
  });

describe('the video Plugin server', () => {
  it('opens its videos, then is ready', () =>
    live(
      Effect.gen(function* () {
        const { lines } = yield* started(tools());
        yield* sayingSoon(lines, 'Ready');
        expect(lines()[0]).toBe('Opening its videos');
      }),
    ));

  it('queues a saved video, downloads it with its progress, and keeps its file', () =>
    live(
      Effect.gen(function* () {
        const state = tools({ held: yield* Deferred.make<void>() });
        const { client, lines, files } = yield* started(state);
        const saved = yield* client.save_video({ url: `${YOUTUBE}&si=abc` });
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
          channel: 'Ada’s channel',
          duration: 212,
        });
        yield* sayingSoon(lines, 'Downloading 1 of 1 — 50%');
        yield* Deferred.succeed(state.held!, undefined);
        const ready = yield* until(client, one(saved.id, 'ready'));
        const path = `videos/${saved.id}/video.mp4`;
        expect(ready[0]).toMatchObject({
          progress: 1,
          file: path,
          fileUrl: `/c/test/files/${path}`,
          size: 'the video at '.length + YOUTUBE.length,
        });
        expect(ready[0]!.readyAt).not.toBeNull();
        expect(files()).toEqual([path]);
        expect(yield* client.video_info({ id: saved.id })).toEqual(ready[0]);
        yield* sayingSoon(lines, 'Ready');
      }),
    ));

  it('downloads one video at a time, oldest first, and counts them', () =>
    live(
      Effect.gen(function* () {
        const state = tools({ held: yield* Deferred.make<void>() });
        const { client, lines } = yield* started(state);
        const first = yield* client.save_video({ url: 'https://vimeo.com/1' });
        yield* Effect.sleep('2 millis');
        const second = yield* client.save_video({ url: 'https://vimeo.com/2' });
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
        const saved = yield* client.save_video({ url: 'vimeo.com/7' });
        const failed = yield* until(client, one(saved.id, 'failed'));
        expect(failed[0]).toMatchObject({
          error: 'Video unavailable',
          progress: 0,
        });
        state.failing = new Map();
        expect(yield* tool('retry_video', { id: saved.id })).toMatchObject({
          state: 'queued',
          error: null,
        });
        yield* until(client, one(saved.id, 'ready'));
        const ready = yield* client.retry_video({ id: saved.id });
        expect(ready.state).toBe('ready');
      }),
    ));

  it('gives back the video already saved, however its link is written', () =>
    live(
      Effect.gen(function* () {
        const { client } = yield* started(tools());
        const first = yield* client.save_video({ url: YOUTUBE });
        for (const url of [
          'youtu.be/dQw4w9WgXcQ?si=xyz',
          'https://m.youtube.com/watch?v=dQw4w9WgXcQ&feature=share',
          'https://www.youtube.com/shorts/dQw4w9WgXcQ',
          `${YOUTUBE}#t=10`,
        ])
          expect((yield* client.save_video({ url })).id).toBe(first.id);
        const other = yield* client.save_video({
          url: 'https://www.youtube.com/watch?v=other',
        });
        expect(other.id).not.toBe(first.id);
        expect((yield* client.list_videos()).videos).toHaveLength(2);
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
          expect((yield* Effect.flip(client.save_video({ url })))._tag).toBe(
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
          list: 'videos',
          url: 'https://vimeo.com/9',
          title: 'Left halfway',
          channel: null,
          duration: null,
          thumbnail: null,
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
          Effect.orDie(videosTable.entities.videos.insert(stored)),
        );
        const { client } = yield* Plugin.test(
          VideoPlugin,
          videoServer(Layer.merge(fakeTools(state), seeded)),
        );
        const ready = yield* until(client, one('left', 'ready'));
        expect(ready[0]?.file).toBe('videos/left/video.mp4');
        expect(state.asked).toEqual(['https://vimeo.com/9']);
      }),
    ));

  it('removes a video with its file, and stops one being downloaded', () =>
    live(
      Effect.gen(function* () {
        const state = tools();
        const { client, files } = yield* started(state);
        const kept = yield* client.save_video({ url: 'https://vimeo.com/1' });
        yield* until(client, one(kept.id, 'ready'));
        expect(files()).toEqual([`videos/${kept.id}/video.mp4`]);
        expect(yield* client.remove_video({ id: kept.id })).toEqual({
          removed: kept.id,
        });
        expect(files()).toEqual([]);
        state.held = yield* Deferred.make<void>();
        const busy = yield* client.save_video({ url: 'https://vimeo.com/2' });
        yield* until(client, one(busy.id, 'downloading'));
        yield* client.remove_video({ id: busy.id });
        yield* Deferred.succeed(state.held, undefined);
        yield* Effect.sleep('30 millis');
        expect(files()).toEqual([]);
        expect((yield* client.list_videos()).videos).toEqual([]);
        expect(
          (yield* Effect.flip(client.remove_video({ id: busy.id })))._tag,
        ).toBe('VideoNotFound');
        expect(
          (yield* Effect.flip(client.video_info({ id: 'nope' })))._tag,
        ).toBe('VideoNotFound');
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
        const waiting = yield* client.save_video({
          url: 'https://vimeo.com/3',
        });
        yield* Effect.sleep('30 millis');
        expect((yield* client.video_info({ id: waiting.id })).state).toBe(
          'queued',
        );
        state.missing = [];
        yield* client.save_video({ url: 'https://vimeo.com/4' });
        yield* until(
          client,
          (videos) =>
            videos.length === 2 &&
            videos.every(({ state: now }) => now === 'ready'),
        );
      }),
    ));
});

describe('the video Plugin definition', () => {
  it('offers nine MCP tools, each saying whether it changes anything', () => {
    expect(
      VideoPlugin.tools.map(({ name, changes }) => [name, changes]),
    ).toEqual([
      ['save_video', true],
      ['list_videos', false],
      ['video_info', false],
      ['retry_video', true],
      ['remove_video', true],
      ['trim_video', true],
      ['cancel_trim', true],
      ['video_transcript', false],
      ['video_summary', false],
    ]);
  });

  it('declares its one table', () => {
    expect(VideoPlugin.tables.map((table) => table.meta.logicalName)).toEqual([
      'videos',
    ]);
  });
});
