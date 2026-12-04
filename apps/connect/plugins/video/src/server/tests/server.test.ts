import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Effect, type Scope, Stream } from 'effect';
import { afterEach, describe, expect, it } from 'vitest';
import { Plugin } from '@kestack/connect-plugin';
import { clientAt, mcpAt, serving } from '@kestack/connect-plugin/testing/node';
import { type Video, VideoApi, VideoPlugin } from '../../contract/index.ts';
import { type FakeOptions, fakeEdges, fakeServerWith } from '../fake.ts';
import { serveVideos } from '../serve.ts';
import { diskAt } from '../services/disk/real/index.ts';

const LINK = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';
const ID = 'dQw4w9WgXcQ';
const ASSETS = `/plugin-assets/c1/video/default/${ID}`;

const folders: Array<string> = [];
afterEach(() => {
  for (const folder of folders.splice(0))
    rmSync(folder, { recursive: true, force: true });
});

const dataFolder = () => {
  const data = mkdtempSync(join(tmpdir(), 'video-'));
  folders.push(data);
  return data;
};

const live = <A, E>(effect: Effect.Effect<A, E, Scope.Scope>) =>
  Effect.runPromise(Effect.scoped(effect));

const READY: FakeOptions = {
  beat: '1 millis',
  speechInstalled: true,
  cookies: true,
};

const videoAt = (data: string, options: FakeOptions = READY) =>
  Effect.gen(function* () {
    const server = Plugin.server(
      VideoPlugin,
      serveVideos(fakeEdges({ ...options, disk: diskAt(data) })),
    );
    const { at, told } = yield* serving(server, data);
    return { at, told, video: yield* clientAt(VideoApi, at) };
  });

type Client = Effect.Success<ReturnType<typeof videoAt>>['video'];

const until = (client: Client, id: string, done: (video: Video) => boolean) =>
  client.Videos({ '>': null }).pipe(
    Stream.flattenIterable,
    Stream.map(({ value }) => value),
    Stream.filter((video) => video.id === id && done(video)),
    Stream.runHead,
    Effect.map((found) => {
      if (found._tag === 'None') throw new Error(`${id} never got there`);
      return found.value;
    }),
    Effect.timeout('20 seconds'),
  );

const detailOf = (client: Client, id: string) =>
  client.Detail({ id, '>': null }).pipe(
    Stream.flattenIterable,
    Stream.runHead,
    Effect.map((found) => (found._tag === 'Some' ? found.value : null)),
  );

const stepOf = (video: Video, step: Video['steps'][number]['step']) =>
  video.steps.find((each) => each.step === step)!;

describe('the video Plugin Server on its address, on the fake services', () => {
  it('tells Connect it is ready at once, while Setup still downloads', () =>
    live(
      Effect.gen(function* () {
        const { told, video } = yield* videoAt(dataFolder(), {
          beat: '50 millis',
          cookies: true,
        });
        expect(told).toEqual([
          { _tag: 'Line', text: 'Opening its videos', kind: 'success' },
          { _tag: 'Ready' },
        ]);
        const first = yield* Stream.runHead(video.Setup());
        expect(first._tag === 'Some' && first.value.ready).toBe(false);
      }),
    ));

  it('says on its Status Line what Setup downloads, then that it is ready', () =>
    live(
      Effect.gen(function* () {
        const { told } = yield* videoAt(dataFolder(), {
          beat: '1 millis',
          cookies: true,
        });
        const READY = {
          _tag: 'Line',
          text: 'Ready to make videos',
          kind: 'success',
        };
        yield* Effect.sleep('10 millis').pipe(
          Effect.repeat({
            until: () =>
              told.some(
                (said) => said._tag === 'Line' && said.text === READY.text,
              ),
          }),
          Effect.timeout('10 seconds'),
        );
        expect(told).toContainEqual({
          _tag: 'Line',
          text: 'Downloading speech model 50%',
          kind: 'success',
        });
        expect(told.at(-1)).toEqual(READY);
      }),
    ));

  it('makes a short video from a link, with its transcripts, summary and cuts', () =>
    live(
      Effect.gen(function* () {
        const { video } = yield* videoAt(dataFolder());
        const made = yield* video.Create({ url: LINK, strength: 'normal' });
        expect(made.value).toMatchObject({ id: ID, state: 'queued' });
        const done = yield* until(video, ID, ({ state }) => state === 'done');
        expect(done.steps.every(({ state }) => state === 'done')).toBe(true);
        expect(done.title).toContain('How rivers shape a valley');
        expect(done.assets).toEqual({
          thumbnail: `${ASSETS}/thumbnail.jpg`,
          video: `${ASSETS}/video.mp4`,
          original: `${ASSETS}/original.mp4`,
          transcript: `${ASSETS}/transcript.md`,
          transcriptFull: `${ASSETS}/transcript-full.md`,
          summary: `${ASSETS}/summary.md`,
        });
        expect(done.result!.duration).toBeLessThan(done.duration!);
        expect(done.bytes).toBeGreaterThan(4_000_000);
        expect(done.waiting).toBeNull();
        const entity = yield* detailOf(video, ID);
        expect(entity!.value.updatedAt).toBeGreaterThanOrEqual(done.createdAt);
        const detail = entity!.value;
        expect(detail.transcript!.trimmed.length).toBeLessThan(
          detail.transcript!.full.length,
        );
        expect(detail.summary!.chapters[0]).toMatchObject({ title: 'Rivers' });
        expect(detail.cuts!.removed).toContainEqual(
          expect.objectContaining({
            kind: 'ad',
            reason: 'sponsor read for a VPN',
          }),
        );
        const log = yield* Stream.runHead(video.Log({ id: ID, '>': null }));
        const lines = log._tag === 'Some' ? log.value.map((l) => l.value) : [];
        expect(lines[0]).toMatchObject({ step: 'create' });
        expect(lines.at(-1)).toMatchObject({ step: 'done' });
        expect(lines.some((line) => line.label === 'ads')).toBe(true);
      }),
    ));

  it('refuses a link that is not YouTube, and a video it already has', () =>
    live(
      Effect.gen(function* () {
        const { video } = yield* videoAt(dataFolder());
        const wrong = yield* Effect.flip(
          video.Create({ url: 'https://example.com/x', strength: 'light' }),
        );
        expect(wrong._tag).toBe('NotYouTube');
        yield* video.Create({ url: LINK, strength: 'light' });
        const twice = yield* Effect.flip(
          video.Create({ url: `https://youtu.be/${ID}`, strength: 'light' }),
        );
        expect(twice).toMatchObject({ _tag: 'VideoExists', id: ID });
      }),
    ));

  it('queues a video while Setup is not ready, then makes it', () =>
    live(
      Effect.gen(function* () {
        const { video } = yield* videoAt(dataFolder(), {
          beat: '5 millis',
          cookies: true,
        });
        const made = yield* video.Create({ url: LINK, strength: 'normal' });
        expect(made.value.state).toBe('queued');
        const waiting = yield* until(
          video,
          ID,
          ({ latest }) => latest === 'Waiting for Setup to finish',
        );
        expect(stepOf(waiting, 'info').state).toBe('pending');
        expect(waiting).toMatchObject({ state: 'queued', waiting: 'setup' });
        yield* until(video, ID, ({ state }) => state === 'done');
      }),
    ));

  it('stops, resumes and deletes a video, files and all', () =>
    live(
      Effect.gen(function* () {
        const data = dataFolder();
        const { video } = yield* videoAt(data, { ...READY, beat: '20 millis' });
        yield* video.Create({ url: LINK, strength: 'normal' });
        yield* until(
          video,
          ID,
          (now) => stepOf(now, 'download').state === 'running',
        );
        const stopped = yield* video.Stop({ id: ID });
        expect(stopped.value.state).toBe('stopped');
        expect(stopped.value.latest).toMatch(/^stopped during download/);
        expect(stepOf(stopped.value, 'info').state).toBe('done');
        expect(stepOf(stopped.value, 'download').state).toBe('pending');
        const resumed = yield* video.Resume({ id: ID });
        expect(['queued', 'running']).toContain(resumed.value.state);
        yield* until(video, ID, ({ state }) => state === 'done');
        expect(existsSync(join(data, 'assets', ID, 'video.mp4'))).toBe(true);
        yield* video.Delete({ id: ID });
        expect(existsSync(join(data, 'assets', ID))).toBe(false);
        expect(existsSync(join(data, 'work', ID))).toBe(false);
        const tombstone = yield* video.Videos({ '>': null }).pipe(
          Stream.flattenIterable,
          Stream.filter(({ value }) => value.id === ID),
          Stream.runHead,
        );
        expect(tombstone._tag === 'Some' && tombstone.value.meta._d).toBe(true);
        const gone = yield* detailOf(video, ID);
        expect(gone?.meta._d).toBe(true);
        const missing = yield* Effect.flip(video.Stop({ id: ID }));
        expect(missing._tag).toBe('VideoNotFound');
      }),
    ));

  it('makes the clip of a cut once, and gives its asset ref', () =>
    live(
      Effect.gen(function* () {
        const { video } = yield* videoAt(dataFolder());
        const early = yield* Effect.flip(video.MakeClip({ id: ID, n: 0 }));
        expect(early._tag).toBe('VideoNotFound');
        yield* video.Create({ url: LINK, strength: 'normal' });
        yield* until(video, ID, ({ state }) => state === 'done');
        const [first, again] = yield* Effect.all(
          [video.MakeClip({ id: ID, n: 0 }), video.MakeClip({ id: ID, n: 0 })],
          { concurrency: 'unbounded' },
        );
        expect(first.ref).toMatch(
          new RegExp(`^${ASSETS}/clips/0-[0-9a-f]{8}\\.mp4$`),
        );
        expect(again).toEqual(first);
        expect(first.removed[0]!.start).toBeGreaterThanOrEqual(0);
        const missing = yield* Effect.flip(video.MakeClip({ id: ID, n: 999 }));
        expect(missing._tag).toBe('ClipFailed');
      }),
    ));

  it('carries on after a restart from the steps it had done', async () => {
    const data = dataFolder();
    const slow: FakeOptions = { ...READY, beat: '20 millis' };
    await live(
      Effect.gen(function* () {
        const { video } = yield* videoAt(data, slow);
        yield* video.Create({ url: LINK, strength: 'heavy' });
        yield* until(video, ID, (now) => stepOf(now, 'audio').state === 'done');
      }),
    );
    const after = await live(
      Effect.gen(function* () {
        const { video } = yield* videoAt(data, slow);
        const done = yield* until(video, ID, ({ state }) => state === 'done');
        const log = yield* Stream.runHead(video.Log({ id: ID, '>': null }));
        return {
          done,
          lines: log._tag === 'Some' ? log.value.map(({ value }) => value) : [],
        };
      }),
    );
    expect(after.done.strength).toBe('heavy');
    expect(after.lines.filter(({ step }) => step === 'info')).toHaveLength(1);
    expect(after.lines.filter(({ step }) => step === 'audio')).toHaveLength(1);
  });

  it('offers its tools over MCP, on the same videos', () =>
    live(
      Effect.gen(function* () {
        const { at, video } = yield* videoAt(dataFolder());
        const call = yield* Effect.promise(() => mcpAt(at));
        const tools = yield* Effect.promise(() => call('tools/list', {}));
        expect(
          tools.tools.map(({ name }: { name: string }) => name).sort(),
        ).toEqual([
          'create_video',
          'get_summary',
          'get_transcript',
          'list_videos',
        ]);
        const created = yield* Effect.promise(() =>
          call('tools/call', {
            name: 'create_video',
            arguments: { url: LINK },
          }),
        );
        expect(created.structuredContent).toMatchObject({ id: ID });
        const early = yield* Effect.promise(() =>
          call('tools/call', { name: 'get_summary', arguments: { id: ID } }),
        );
        expect(early.isError).toBe(true);
        yield* until(video, ID, ({ state }) => state === 'done');
        const summary = yield* Effect.promise(() =>
          call('tools/call', { name: 'get_summary', arguments: { id: ID } }),
        );
        expect(summary.structuredContent.summary.overview).toContain('rivers');
        const transcript = yield* Effect.promise(() =>
          call('tools/call', {
            name: 'get_transcript',
            arguments: { id: ID, which: 'full' },
          }),
        );
        expect(transcript.structuredContent.lines.length).toBeGreaterThan(5);
        const listed = yield* Effect.promise(() =>
          call('tools/call', { name: 'list_videos', arguments: {} }),
        );
        expect(listed.structuredContent.videos).toEqual([
          expect.objectContaining({
            id: ID,
            state: 'done',
            video: `${ASSETS}/video.mp4`,
          }),
        ]);
      }),
    ));

  it('in fake mode, opens on videos in every state, the done one complete and the stopped one able to go on', () =>
    live(
      Effect.gen(function* () {
        const data = dataFolder();
        const { at } = yield* serving(
          fakeServerWith({ beat: '5 millis', disk: diskAt(data) }),
          data,
        );
        const video = yield* clientAt(VideoApi, at);
        const first = yield* Stream.runHead(video.Videos({ '>': null }));
        const states = Object.fromEntries(
          (first._tag === 'Some' ? first.value : []).map(({ value }) => [
            value.id,
            value.state,
          ]),
        );
        expect(states).toMatchObject({
          seedDone001: 'done',
          seedStop001: 'stopped',
          seedFail001: 'failed',
        });
        expect(['queued', 'running']).toContain(states['riverValley']);
        expect(['queued', 'running']).toContain(states['glacierU001']);
        const done = yield* detailOf(video, 'seedDone001');
        expect(done!.value.summary).not.toBeNull();
        const clip = yield* video.MakeClip({ id: 'seedDone001', n: 0 });
        expect(clip.ref).toContain('/seedDone001/clips/0-');
        yield* until(video, 'glacierU001', ({ state }) => state === 'done');
        yield* video.Resume({ id: 'seedStop001' });
        const resumed = yield* until(
          video,
          'seedStop001',
          ({ state }) => state === 'done',
        );
        expect(resumed.result?.cuts).toBeGreaterThan(0);
      }),
    ));
});
