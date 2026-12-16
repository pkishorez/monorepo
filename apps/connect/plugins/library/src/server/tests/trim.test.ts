import { Deferred, Effect, Layer, type Scope, Stream } from 'effect';
import { describe, expect, it } from 'vitest';
import { Plugin } from '@kestack/connect-plugin/server';
import type { Item } from '../../actions.ts';
import { LibraryPlugin } from '../../plugin.ts';
import { libraryTable } from '../../tables.ts';
import { fakeTools, TALK, TALK_LENGTH, type Tools, tools } from '../../fake.ts';
import { libraryServer } from '../index.ts';

const live = <A, E>(effect: Effect.Effect<A, E, Scope.Scope>) =>
  Effect.runPromise(Effect.scoped(effect));

const started = (state: Tools) =>
  Plugin.test(LibraryPlugin, libraryServer({ tools: fakeTools(state) }));

type Client = Effect.Success<ReturnType<typeof started>>['client'];

const until = (client: Client, holds: (video: Item) => boolean) =>
  Effect.map(
    Stream.runHead(
      Stream.filter(client.watch(), (videos) => videos.some(holds)),
    ),
    (found) => (found._tag === 'Some' ? found.value.find(holds)! : null),
  ).pipe(Effect.timeout('5 seconds'), Effect.orDie);

const trimmed = (id: string) => (video: Item) =>
  video.id === id && video.edit?.state === 'ready';

const failedEdit = (id: string) => (video: Item) =>
  video.id === id && video.edit?.state === 'failed';

const saved = (
  client: Client,
  choice: 'fillers' | 'light' | 'normal' | 'heavy',
) => client.save_item({ url: 'https://vimeo.com/1', trim: choice });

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
          file: `items/${video.id}/trimmed-${video.edit!.askedAt}.mp4`,
        });
        expect(done.edit!.length!).toBeLessThan(TALK_LENGTH - 5);
        expect(done.edit!.cuts!).toBeGreaterThan(3);
        expect(done.trimmedUrl).toBe(
          `/c/test/files/items/${video.id}/trimmed-${video.edit!.askedAt}.mp4`,
        );
        expect(done.language).toBe('en');
        expect(files()).toEqual([
          `items/${video.id}/cuts.json`,
          `items/${video.id}/picture`,
          `items/${video.id}/trim.json`,
          `items/${video.id}/trimmed-${video.edit!.askedAt}.mp4`,
          `items/${video.id}/video.mp4`,
          `items/${video.id}/words.json`,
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
          lengths[choice] = done.edit!.length ?? TALK_LENGTH;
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
        const short = yield* client.item_transcript({ id: video.id });
        expect(short).toMatchObject({
          version: 'trimmed',
          ready: true,
          why: null,
        });
        const text = short.lines.map(({ text }) => text).join(' ');
        expect(text).not.toContain('sponsor');
        expect(text).not.toMatch(/\bUm\b/);
        expect(text).toContain('Welcome to the talk');
        const whole = yield* client.item_transcript({
          id: video.id,
          version: 'original',
        });
        expect(whole.lines.map(({ text }) => text).join(' ')).toContain(
          'sponsor',
        );
        expect(whole.lines.length).toBe(6);
        expect(short.lines.at(-1)!.end).toBeLessThan(whole.lines.at(-1)!.end);
        const summary = yield* client.item_summary({ id: video.id });
        expect(summary).toMatchObject({ ready: true, why: null });
        expect(summary.overview).toContain('trimming');
        expect(summary.chapters.map(({ text }) => text)).toEqual([
          'Welcome',
          'Pauses',
        ]);
        expect(summary.chapters[1]!.atOriginal).toBeGreaterThan(
          summary.chapters[1]!.at!,
        );
        const { ready, cuts } = yield* client.item_cuts({ id: video.id });
        expect(ready).toBe(true);
        expect(cuts.map(({ kind }) => kind)).toEqual(
          expect.arrayContaining(['pause', 'filler', 'ad']),
        );
        expect(cuts.find(({ kind }) => kind === 'ad')).toMatchObject({
          reason: 'sponsor read for a VPN',
          text: expect.stringContaining('sponsor'),
        });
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
        const short = yield* client.item_transcript({ id: video.id });
        const text = short.lines.map(({ text }) => text).join(' ');
        expect(text).toContain('sponsor');
        expect(text).not.toMatch(/\bUm\b/);
        const summary = yield* client.item_summary({ id: video.id });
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
          'This video is in German. Only English works for now.',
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
        const again = yield* client.trim_item({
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

  it('keeps the trim before it when trimming again fails, and says why', () =>
    live(
      Effect.gen(function* () {
        const state = tools();
        const { client } = yield* started(state);
        const video = yield* saved(client, 'normal');
        const before = (yield* until(client, trimmed(video.id)))!;
        state.cutFails = 'ffmpeg could not cut the picture';
        yield* client.trim_item({ id: video.id, choice: 'heavy' });
        const after = (yield* until(
          client,
          (each) => each.edit?.state === 'ready' && each.edit.error !== null,
        ))!;
        expect(after.trimmedUrl).toBe(before.trimmedUrl);
        expect(after.edit).toMatchObject({
          choice: 'normal',
          error: 'ffmpeg could not cut the picture',
        });
        expect((yield* client.item_summary({ id: video.id })).ready).toBe(true);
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
        yield* client.trim_item({ id: video.id, choice: 'heavy' });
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
        expect(files()).toContain(`items/${video.id}/video.mp4`);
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
        yield* client.trim_item({ id: video.id, choice: 'heavy' });
        yield* until(client, (now) => now.edit?.step === 'summing');
        const back = yield* client.cancel_trim({ id: video.id });
        expect(back.edit).toEqual(first.edit);
        yield* Effect.sleep('20 millis');
        expect(files().filter((path) => path.includes('trimmed'))).toEqual([
          first.edit!.file,
        ]);
        expect(state.rendered.length).toBe(2);
      }),
    ));

  it('trims again into a new file, and the old one goes', () =>
    live(
      Effect.gen(function* () {
        const { client, files } = yield* started(tools());
        const video = yield* saved(client, 'light');
        const first = (yield* until(client, trimmed(video.id)))!;
        yield* client.trim_item({ id: video.id, choice: 'heavy' });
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
          client.item_transcript({ id: video.id }),
          ({ lines }) => lines.map(({ text }) => text).join(' '),
        );
        const light = yield* textOf;
        expect(light).not.toContain('sponsor');
        expect(light).toContain('thanks for watching');
        yield* client.trim_item({ id: video.id, choice: 'normal' });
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
        expect(failed.edit!.error).toContain('Something broke');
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
            libraryTable.entities.items.insert({
              id: 'left',
              list: 'items',
              url: 'https://vimeo.com/9',
              title: 'Left behind',
              kind: 'video' as const,
              want: 'ready' as const,
              source: 'vimeo.com',
              about: '',
              picture: null,
              framed: false,
              next: true,
              folder: null,
              placedAt: 1,
              watched: 0,
              duration: null,
              state: 'ready',
              progress: 1,
              error: null,
              file: 'items/left/video.mp4',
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
          LibraryPlugin,
          libraryServer({ tools: Layer.merge(fakeTools(state), seeded) }),
        );
        const done = (yield* until(client, trimmed('left')))!;
        expect(done.edit!.choice).toBe('normal');
        expect(state.rendered).toEqual([
          expect.objectContaining({ file: 'items/left/video.mp4' }),
        ]);
      }),
    ));

  it('says the transcript and summary are not there before a trim', () =>
    live(
      Effect.gen(function* () {
        const state = tools();
        const { client } = yield* started(state);
        const video = yield* client.save_item({
          url: 'https://vimeo.com/1',
          want: 'download',
        });
        expect(yield* client.item_transcript({ id: video.id })).toMatchObject({
          ready: false,
          version: 'original',
          lines: [],
        });
        expect((yield* client.item_summary({ id: video.id })).ready).toBe(
          false,
        );
      }),
    ));

  it('leaves a video with nothing worth cutting as it is, summed up', () =>
    live(
      Effect.gen(function* () {
        const state = tools({ tight: true });
        const { client, files } = yield* started(state);
        const video = yield* saved(client, 'light');
        const done = (yield* until(client, trimmed(video.id)))!;
        expect(done.edit).toMatchObject({ cuts: 0, file: null, length: null });
        expect(done.trimmedUrl).toBeNull();
        expect(state.rendered).toEqual([]);
        expect(files()).toContain(`items/${video.id}/video.mp4`);
        expect((yield* client.item_summary({ id: video.id })).ready).toBe(true);
        expect(yield* client.item_transcript({ id: video.id })).toMatchObject({
          version: 'original',
          ready: true,
        });
      }),
    ));

  it('keeps only the summary and transcript, hearing just the sound', () =>
    live(
      Effect.gen(function* () {
        const state = tools();
        const { client, files } = yield* started(state);
        const video = yield* client.save_item({
          url: 'https://vimeo.com/1',
          want: 'summary',
        });
        const done = (yield* until(client, trimmed(video.id)))!;
        expect(done).toMatchObject({
          want: 'summary',
          state: 'ready',
          file: null,
          fileUrl: null,
          trimmedUrl: null,
        });
        expect(state.asked).toEqual(['the sound of https://vimeo.com/1']);
        expect(state.rendered).toEqual([]);
        yield* Effect.sleep('20 millis');
        expect(files()).toEqual([
          `items/${video.id}/picture`,
          `items/${video.id}/trim.json`,
          `items/${video.id}/words.json`,
        ]);
        expect((yield* client.item_summary({ id: video.id })).ready).toBe(true);
        expect(
          (yield* client.item_transcript({ id: video.id })).lines.length,
        ).toBe(6);
      }),
    ));

  it('fails a summary on its own when Claude is away, and tries again', () =>
    live(
      Effect.gen(function* () {
        const state = tools({ claude: 'Claude Code is not signed in.' });
        const { client } = yield* started(state);
        const video = yield* client.save_item({
          url: 'https://vimeo.com/1',
          want: 'summary',
        });
        const failed = (yield* until(client, failedEdit(video.id)))!;
        expect(failed.edit!.error).toContain('not signed in');
        state.claude = null;
        yield* client.retry_item({ id: video.id });
        yield* until(client, trimmed(video.id));
        expect(state.asked).toHaveLength(1);
      }),
    ));

  it('changes what is kept: to the summary, to the whole video, and back', () =>
    live(
      Effect.gen(function* () {
        const state = tools();
        const { client, files } = yield* started(state);
        const video = yield* saved(client, 'normal');
        const { id } = video;
        yield* until(client, trimmed(id));
        const prompts = state.prompts.length;
        const less = yield* client.want_item({ id, want: 'summary' });
        expect(less).toMatchObject({ want: 'summary', file: null });
        expect(less.edit).toMatchObject({ state: 'ready', file: null });
        expect(state.prompts).toHaveLength(prompts);
        expect(files().filter((path) => path.endsWith('.mp4'))).toEqual([]);
        yield* client.want_item({ id, want: 'download' });
        const whole = (yield* until(
          client,
          (now) => now.state === 'ready' && now.file !== null,
        ))!;
        expect(whole).toMatchObject({ want: 'download', edit: null });
        expect((yield* client.item_summary({ id })).ready).toBe(false);
        yield* client.want_item({ id, want: 'ready' });
        const again = (yield* until(client, trimmed(id)))!;
        expect(again.edit!.file).not.toBeNull();
        expect(state.asked).toHaveLength(2);
      }),
    ));

  it('changes its mind while the video still downloads', () =>
    live(
      Effect.gen(function* () {
        const state = tools({ held: yield* Deferred.make<void>() });
        const { client, files } = yield* started(state);
        const video = yield* saved(client, 'normal');
        yield* until(client, (now) => now.state === 'downloading');
        yield* client.want_item({ id: video.id, want: 'summary' });
        yield* Deferred.succeed(state.held!, undefined);
        yield* until(client, trimmed(video.id));
        expect(state.asked).toEqual([
          'https://vimeo.com/1',
          'the sound of https://vimeo.com/1',
        ]);
        expect(files().filter((path) => path.endsWith('.mp4'))).toEqual([]);
      }),
    ));

  it('ends as the last of two quick changes asked', () =>
    live(
      Effect.gen(function* () {
        const { client } = yield* started(tools());
        const { id } = yield* saved(client, 'light');
        yield* until(client, trimmed(id));
        yield* Effect.all(
          [
            client.want_item({ id, want: 'summary' }),
            client.want_item({ id, want: 'ready' }),
            client.want_item({ id, want: 'download' }),
          ],
          { concurrency: 'unbounded' },
        );
        const last = yield* client.item_info({ id });
        const settled = yield* until(
          client,
          (video) =>
            video.state === 'ready' &&
            (video.edit === null || video.edit.state === 'ready'),
        );
        expect(settled?.want).toBe(last.want);
        expect(settled?.fileUrl === null).toBe(last.want === 'summary');
      }),
    ));

  it('stops a trim asked to stop just as it starts', () =>
    live(
      Effect.gen(function* () {
        const state = tools({ cutting: yield* Deferred.make<void>() });
        const { client } = yield* started(state);
        const { id } = yield* client.save_item({
          url: 'https://vimeo.com/1',
          want: 'download',
        });
        yield* until(client, (video) => video.state === 'ready');
        const [, back] = yield* Effect.all(
          [
            client.trim_item({ id, choice: 'light' }),
            client.cancel_trim({ id }),
          ],
          { concurrency: 'unbounded' },
        );
        expect(back.edit).toBeNull();
        yield* Deferred.succeed(state.cutting!, undefined);
        const item = yield* client.item_info({ id });
        expect(item.edit).toBeNull();
        expect(state.rendered).toEqual([]);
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
        yield* client.remove_item({ id: video.id });
        expect(files()).toEqual([]);
      }),
    ));

  it('hears every word of the talk', () => {
    expect(TALK.length).toBeGreaterThan(40);
  });
});
