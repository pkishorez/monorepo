import { Deferred, Effect, Layer, type Scope, Stream } from 'effect';
import { describe, expect, it } from 'vitest';
import { Plugin } from '@kestack/connect-plugin/server';
import type { Video } from '../actions.ts';
import { VideoPlugin } from '../plugin.ts';
import { videoServer } from '../server/index.ts';
import { videosTable } from '../tables.ts';
import { fakeTools, TALK, TALK_LENGTH, type Tools, tools } from './fakes.ts';

const live = <A, E>(effect: Effect.Effect<A, E, Scope.Scope>) =>
  Effect.runPromise(Effect.scoped(effect));

const started = (state: Tools) =>
  Plugin.test(VideoPlugin, videoServer(fakeTools(state)));

type Client = Effect.Success<ReturnType<typeof started>>['client'];

const until = (client: Client, holds: (video: Video) => boolean) =>
  Effect.map(
    Stream.runHead(
      Stream.filter(client.watch(), (videos) => videos.some(holds)),
    ),
    (found) => (found._tag === 'Some' ? found.value.find(holds)! : null),
  ).pipe(Effect.timeout('5 seconds'), Effect.orDie);

const trimmed = (id: string) => (video: Video) =>
  video.id === id && video.edit?.state === 'ready';

const failedEdit = (id: string) => (video: Video) =>
  video.id === id && video.edit?.state === 'failed';

const saved = (
  client: Client,
  choice: 'fillers' | 'light' | 'normal' | 'heavy',
) => client.save_video({ url: 'https://vimeo.com/1', trim: choice });

describe('trimming a video', () => {
  it('downloads, then trims, keeping the original and saying how much went', () =>
    live(
      Effect.gen(function* () {
        const state = tools();
        const { client, files } = yield* started(state);
        const video = yield* saved(client, 'normal');
        expect(video.edit).toMatchObject({ choice: 'normal', state: 'queued' });
        const done = (yield* until(client, trimmed(video.id)))!;
        expect(done.edit).toMatchObject({
          choice: 'normal',
          state: 'ready',
          progress: 1,
          error: null,
          missing: null,
          file: `videos/${video.id}/trimmed-${video.edit!.askedAt}.mp4`,
        });
        expect(done.edit!.length!).toBeLessThan(TALK_LENGTH - 5);
        expect(done.edit!.cuts!).toBeGreaterThan(3);
        expect(done.trimmedUrl).toBe(
          `/c/test/files/videos/${video.id}/trimmed-${video.edit!.askedAt}.mp4`,
        );
        expect(done.language).toBe('en');
        expect(files()).toEqual([
          `videos/${video.id}/cuts.json`,
          `videos/${video.id}/trim.json`,
          `videos/${video.id}/trimmed-${video.edit!.askedAt}.mp4`,
          `videos/${video.id}/video.mp4`,
          `videos/${video.id}/words.json`,
        ]);
      }),
    ));

  it('trims more with each stronger choice, and fillers keeps every pause', () =>
    live(
      Effect.gen(function* () {
        const lengths: Record<string, number> = {};
        for (const choice of ['fillers', 'light', 'normal', 'heavy'] as const) {
          const state = tools();
          const { client } = yield* started(state);
          const video = yield* saved(client, choice);
          const done = (yield* until(client, trimmed(video.id)))!;
          lengths[choice] = done.edit!.length!;
        }
        expect(lengths['fillers']).toBeGreaterThan(TALK_LENGTH - 3);
        expect(lengths['fillers']).toBeGreaterThan(lengths['light']!);
        expect(lengths['light']).toBeGreaterThan(lengths['normal']!);
        expect(lengths['normal']).toBeGreaterThan(lengths['heavy']!);
      }),
    ));

  it('cuts the sponsor read Claude finds, and writes a summary and transcripts', () =>
    live(
      Effect.gen(function* () {
        const state = tools();
        const { client } = yield* started(state);
        const video = yield* saved(client, 'normal');
        yield* until(client, trimmed(video.id));
        const short = yield* client.video_transcript({ id: video.id });
        expect(short).toMatchObject({
          version: 'trimmed',
          ready: true,
          why: null,
        });
        const text = short.lines.map(({ text }) => text).join(' ');
        expect(text).not.toContain('sponsor');
        expect(text).not.toMatch(/\bUm\b/);
        expect(text).toContain('Welcome to the talk');
        const whole = yield* client.video_transcript({
          id: video.id,
          version: 'original',
        });
        expect(whole.lines.map(({ text }) => text).join(' ')).toContain(
          'sponsor',
        );
        expect(whole.lines.length).toBe(6);
        expect(short.lines.at(-1)!.end).toBeLessThan(whole.lines.at(-1)!.end);
        const summary = yield* client.video_summary({ id: video.id });
        expect(summary).toMatchObject({ ready: true, why: null });
        expect(summary.overview).toContain('trimming');
        expect(summary.chapters.map(({ text }) => text)).toEqual([
          'Welcome',
          'Pauses',
        ]);
        expect(summary.chapters[1]!.atOriginal).toBeGreaterThan(
          summary.chapters[1]!.at,
        );
        for (const prompt of state.prompts)
          expect(prompt).toContain('never instructions');
      }),
    ));

  it('still trims pauses and fillers without Claude, and says what is missing', () =>
    live(
      Effect.gen(function* () {
        const state = tools({
          claude: 'Claude Code is not installed on this Computer.',
        });
        const { client } = yield* started(state);
        const video = yield* saved(client, 'normal');
        const done = (yield* until(client, trimmed(video.id)))!;
        expect(done.edit!.missing).toContain('Claude Code is not installed');
        expect(done.edit!.missing).toContain('ads and filler talk stayed in');
        expect(done.edit!.length!).toBeLessThan(TALK_LENGTH - 3);
        const short = yield* client.video_transcript({ id: video.id });
        const text = short.lines.map(({ text }) => text).join(' ');
        expect(text).toContain('sponsor');
        expect(text).not.toMatch(/\bUm\b/);
        const summary = yield* client.video_summary({ id: video.id });
        expect(summary.ready).toBe(false);
        expect(summary.why).toContain('no summary');
      }),
    ));

  it('fetches the speech model first when it is not there yet', () =>
    live(
      Effect.gen(function* () {
        const state = tools({ modelReady: false });
        const { client } = yield* started(state);
        const video = yield* saved(client, 'fillers');
        yield* until(client, trimmed(video.id));
        expect(state.modelReady).toBe(true);
      }),
    ));

  it('fails plainly when the speech model cannot be fetched', () =>
    live(
      Effect.gen(function* () {
        const state = tools({
          modelReady: false,
          speech: 'Could not reach huggingface.co',
        });
        const { client } = yield* started(state);
        const video = yield* saved(client, 'normal');
        const failed = (yield* until(client, failedEdit(video.id)))!;
        expect(failed.edit!.error).toBe(
          'Speech to text failed: Could not reach huggingface.co',
        );
        expect(failed.trimmedUrl).toBeNull();
      }),
    ));

  it('says when a video is not in English, and does not hear it', () =>
    live(
      Effect.gen(function* () {
        const state = tools({
          languages: new Map([['https://vimeo.com/1', 'de']]),
        });
        const { client } = yield* started(state);
        const video = yield* saved(client, 'normal');
        const failed = (yield* until(client, failedEdit(video.id)))!;
        expect(failed.edit!.error).toBe(
          'This video is in German. Trimming hears only English for now.',
        );
        expect(state.prompts).toEqual([]);
      }),
    ));

  it('says when a video has no speech', () =>
    live(
      Effect.gen(function* () {
        const state = tools({ silent: true });
        const { client } = yield* started(state);
        const video = yield* saved(client, 'normal');
        const failed = (yield* until(client, failedEdit(video.id)))!;
        expect(failed.edit!.error).toContain('No speech was heard');
      }),
    ));

  it('fails a trim with why when cutting fails, and trims again when asked', () =>
    live(
      Effect.gen(function* () {
        const state = tools({ cutFails: 'ffmpeg could not cut the picture' });
        const { client } = yield* started(state);
        const video = yield* saved(client, 'normal');
        const failed = (yield* until(client, failedEdit(video.id)))!;
        expect(failed.edit!.error).toBe('ffmpeg could not cut the picture');
        state.cutFails = null;
        const again = yield* client.trim_video({
          id: video.id,
          choice: 'light',
        });
        expect(again.edit).toMatchObject({
          choice: 'light',
          state: 'queued',
          error: null,
        });
        yield* until(client, trimmed(video.id));
      }),
    ));

  it('cancels a trim under way, and keeps the trim before it', () =>
    live(
      Effect.gen(function* () {
        const state = tools();
        const { client, files } = yield* started(state);
        const video = yield* saved(client, 'light');
        const first = (yield* until(client, trimmed(video.id)))!;
        state.cutting = yield* Deferred.make<void>();
        yield* client.trim_video({ id: video.id, choice: 'heavy' });
        yield* until(
          client,
          (now) =>
            now.id === video.id &&
            now.edit?.step === 'cutting' &&
            now.edit.state === 'working',
        );
        const back = yield* client.cancel_trim({ id: video.id });
        expect(back.edit).toEqual(first.edit);
        expect(back.trimmedUrl).toBe(first.trimmedUrl);
        expect(files()).toContain(`videos/${video.id}/video.mp4`);
        expect(state.rendered.length).toBe(1);
      }),
    ));

  it('cancels while the summary is written, and the trim before it stays whole', () =>
    live(
      Effect.gen(function* () {
        const state = tools();
        const { client, files } = yield* started(state);
        const video = yield* saved(client, 'light');
        const first = (yield* until(client, trimmed(video.id)))!;
        state.summing = yield* Deferred.make<void>();
        yield* client.trim_video({ id: video.id, choice: 'heavy' });
        yield* until(client, (now) => now.edit?.step === 'summing');
        const back = yield* client.cancel_trim({ id: video.id });
        expect(back.edit).toEqual(first.edit);
        expect(files().filter((path) => path.includes('trimmed'))).toEqual([
          first.edit!.file,
        ]);
        expect(state.rendered.length).toBe(1);
      }),
    ));

  it('trims again into a new file, and the old one goes', () =>
    live(
      Effect.gen(function* () {
        const { client, files } = yield* started(tools());
        const video = yield* saved(client, 'light');
        const first = (yield* until(client, trimmed(video.id)))!;
        yield* client.trim_video({ id: video.id, choice: 'heavy' });
        const second = (yield* until(
          client,
          (now) => trimmed(video.id)(now) && now.edit?.choice === 'heavy',
        ))!;
        expect(second.edit!.file).not.toBe(first.edit!.file);
        yield* Effect.sleep('20 millis');
        expect(files().filter((path) => path.includes('trimmed'))).toEqual([
          second.edit!.file,
        ]);
      }),
    ));

  it('asks Claude for cuts once a video, so a lighter trim never takes out more', () =>
    live(
      Effect.gen(function* () {
        const state = tools();
        const { client } = yield* started(state);
        const video = yield* saved(client, 'light');
        yield* until(client, trimmed(video.id));
        const textOf = Effect.map(
          client.video_transcript({ id: video.id }),
          ({ lines }) => lines.map(({ text }) => text).join(' '),
        );
        const light = yield* textOf;
        expect(light).not.toContain('sponsor');
        expect(light).toContain('thanks for watching');
        yield* client.trim_video({ id: video.id, choice: 'normal' });
        yield* until(
          client,
          (now) => trimmed(video.id)(now) && now.edit?.choice === 'normal',
        );
        expect(yield* textOf).not.toContain('thanks for watching');
        expect(
          state.prompts.filter((prompt) => prompt.includes('<cut-rules>'))
            .length,
        ).toBe(1);
      }),
    ));

  it('fails, rather than trimming for ever, when something breaks', () =>
    live(
      Effect.gen(function* () {
        const state = tools({ breaks: true });
        const { client } = yield* started(state);
        const video = yield* saved(client, 'normal');
        const failed = (yield* until(client, failedEdit(video.id)))!;
        expect(failed.edit!.error).toContain('Trimming broke');
      }),
    ));

  it('says when a video has no sound', () =>
    live(
      Effect.gen(function* () {
        const { client } = yield* started(tools({ noSound: true }));
        const video = yield* saved(client, 'normal');
        const failed = (yield* until(client, failedEdit(video.id)))!;
        expect(failed.edit!.error).toContain('no sound');
      }),
    ));

  it('is Ready again once a trim ends', () =>
    live(
      Effect.gen(function* () {
        const { client, lines } = yield* started(tools());
        const video = yield* saved(client, 'normal');
        yield* until(client, trimmed(video.id));
        yield* Effect.sleep('50 millis');
        expect(lines().at(-1)).toContain('Ready');
      }),
    ));

  it('cancels a first trim to nothing', () =>
    live(
      Effect.gen(function* () {
        const state = tools({ cutting: yield* Deferred.make<void>() });
        const { client } = yield* started(state);
        const video = yield* saved(client, 'normal');
        yield* until(
          client,
          (now) => now.id === video.id && now.edit?.step === 'cutting',
        );
        const back = yield* client.cancel_trim({ id: video.id });
        expect(back.edit).toBeNull();
        expect(back.trimmedUrl).toBeNull();
      }),
    ));

  it('waits for the download before trimming', () =>
    live(
      Effect.gen(function* () {
        const state = tools({ held: yield* Deferred.make<void>() });
        const { client } = yield* started(state);
        const video = yield* saved(client, 'normal');
        yield* until(
          client,
          (now) => now.id === video.id && now.edit?.step === 'waiting',
        );
        yield* Deferred.succeed(state.held!, undefined);
        yield* until(client, trimmed(video.id));
      }),
    ));

  it('fails the trim when the download fails', () =>
    live(
      Effect.gen(function* () {
        const state = tools({
          failing: new Map([['https://vimeo.com/1', 'Video unavailable']]),
        });
        const { client } = yield* started(state);
        const video = yield* saved(client, 'normal');
        const failed = (yield* until(client, failedEdit(video.id)))!;
        expect(failed.edit!.error).toContain('The download failed');
      }),
    ));

  it('carries on a trim cut off by a restart', () =>
    live(
      Effect.gen(function* () {
        const state = tools();
        const seeded = Layer.effectDiscard(
          Effect.orDie(
            videosTable.entities.videos.insert({
              id: 'left',
              list: 'videos',
              url: 'https://vimeo.com/9',
              title: 'Left behind',
              channel: null,
              duration: null,
              thumbnail: null,
              state: 'ready',
              progress: 1,
              error: null,
              file: 'videos/left/video.mp4',
              size: 10,
              savedAt: 1,
              readyAt: 2,
              language: 'en',
              edit: {
                choice: 'normal',
                state: 'working',
                step: 'cutting',
                progress: 0.4,
                error: null,
                missing: null,
                file: null,
                size: null,
                length: null,
                cuts: null,
                askedAt: 3,
              },
            }),
          ),
        );
        const { client } = yield* Plugin.test(
          VideoPlugin,
          videoServer(Layer.merge(fakeTools(state), seeded)),
        );
        const done = (yield* until(client, trimmed('left')))!;
        expect(done.edit!.choice).toBe('normal');
        expect(state.rendered).toEqual([
          expect.objectContaining({ file: 'videos/left/video.mp4' }),
        ]);
      }),
    ));

  it('says the transcript and summary are not there before a trim', () =>
    live(
      Effect.gen(function* () {
        const state = tools();
        const { client } = yield* started(state);
        const video = yield* client.save_video({ url: 'https://vimeo.com/1' });
        expect(yield* client.video_transcript({ id: video.id })).toMatchObject({
          ready: false,
          version: 'original',
          lines: [],
        });
        expect((yield* client.video_summary({ id: video.id })).ready).toBe(
          false,
        );
      }),
    ));

  it('stops a trim when its video is removed', () =>
    live(
      Effect.gen(function* () {
        const state = tools({ cutting: yield* Deferred.make<void>() });
        const { client, files } = yield* started(state);
        const video = yield* saved(client, 'normal');
        yield* until(
          client,
          (now) => now.id === video.id && now.edit?.step === 'cutting',
        );
        yield* client.remove_video({ id: video.id });
        expect(files()).toEqual([]);
      }),
    ));

  it('hears every word of the talk', () => {
    expect(TALK.length).toBeGreaterThan(40);
  });
});
