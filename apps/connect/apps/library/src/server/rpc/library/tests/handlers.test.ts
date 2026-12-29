import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Effect, Fiber, Stream } from 'effect';
import { describe, expect, it } from 'vitest';
import {
  add,
  EVERYTHING,
  LINK,
  makeWorld,
  newFolder,
  ONE,
  openServer,
  OTHER_LINK,
  run,
  TWO,
  until,
  videoWhen,
} from '../../../tests/library.ts';

const opened = (options?: Parameters<typeof makeWorld>[0]) =>
  Effect.gen(function* () {
    const folder = newFolder();
    const world = makeWorld(options);
    const { calls, askTool } = yield* openServer(folder, world.layer);
    return { folder, world, library: calls, askTool };
  });

const whyRefused = <E extends { readonly _tag: string }>(
  asked: Effect.Effect<unknown, E>,
) =>
  Effect.map(Effect.flip(asked), (error) =>
    'why' in error ? error.why : error._tag,
  );

describe('AddVideo', () => {
  it('does everything by itself, and keeps what it made', () =>
    run(
      Effect.gen(function* () {
        const { folder, library } = yield* opened();
        const added = yield* add(library);
        expect(added.value).toMatchObject({
          videoId: ONE,
          youtubeId: 'jNQXAC9IVRw',
          settings: EVERYTHING,
        });
        const video = yield* until(library, 'Ready');
        expect(video).toMatchObject({
          title: 'Keeping bees',
          channel: 'The Bee Channel',
          transcript: 'Speech',
          picture: `videos/${ONE}/picture.jpg`,
          original: { path: `videos/${ONE}/original.mp4`, seconds: 40 },
          short: {
            shorten: 'Light',
            file: { path: `videos/${ONE}/short-Light.mp4` },
          },
          summary: true,
          notes: 3,
        });
        expect(readdirSync(join(folder, 'videos', ONE)).sort()).toEqual([
          'cuts-Light.json',
          'found-cuts.json',
          'original.mp4',
          'picture.jpg',
          'short-Light.mp4',
          'summary.json',
          'words.json',
        ]);
        expect(video.short?.file?.seconds).toBeLessThan(35);
        const notes = yield* library.Notes({ videoId: ONE });
        expect(notes.transcript).toHaveLength(4);
        expect(notes.cuts).toContainEqual(
          expect.objectContaining({
            kind: 'Ad',
            reason: 'An advert for the Honey Store',
          }),
        );
        expect(notes.summary).toEqual({
          overview: 'What you need to keep bees.',
          points: [{ text: 'You need a hive', at: 19 }],
          chapters: [
            { text: 'Hello', at: 0 },
            { text: 'What you need', at: 19 },
          ],
        });
      }),
    ));

  it('only downloads when nothing else is asked', () =>
    run(
      Effect.gen(function* () {
        const { library, world } = yield* opened();
        yield* add(library, { settings: { shorten: 'None', summary: false } });
        const video = yield* until(library, 'Ready');
        expect(video).toMatchObject({ transcript: null, short: null });
        expect(yield* world.asked('speech')).toEqual([]);
        expect(yield* world.asked('editor')).toEqual([]);
      }),
    ));

  it('sums up from captions that are good enough, without listening', () =>
    run(
      Effect.gen(function* () {
        const captions = Array.from({ length: 30 }, (_, at) => ({
          text: 'wort.',
          start: at,
          end: at + 0.5,
        }));
        const { library, world } = yield* opened({
          youtube: { language: 'de', captions },
        });
        yield* add(library, { settings: { shorten: 'None', summary: true } });
        expect(yield* until(library, 'Ready')).toMatchObject({
          transcript: 'Captions',
          summary: true,
        });
        expect(yield* world.asked('speech')).toEqual([]);
      }),
    ));

  it('listens when the captions are too thin', () =>
    run(
      Effect.gen(function* () {
        const { library } = yield* opened({
          youtube: { captions: [{ text: 'Bees', start: 0, end: 1 }] },
        });
        yield* add(library, { settings: { shorten: 'None', summary: true } });
        expect((yield* until(library, 'Ready')).transcript).toBe('Speech');
      }),
    ));

  it('refuses what is not a YouTube video, a video twice, and an id that is no UUID', () =>
    run(
      Effect.gen(function* () {
        const { library } = yield* opened();
        expect(
          yield* whyRefused(add(library, { link: 'https://example.com' })),
        ).toBe('This is not the address of a YouTube video');
        yield* add(library);
        expect(yield* whyRefused(add(library, { videoId: TWO }))).toBe(
          'This video is in your Library already',
        );
        expect(
          (yield* Effect.exit(
            add(library, { videoId: '../../etc', link: OTHER_LINK }),
          ))._tag,
        ).toBe('Failure');
      }),
    ));
});

describe('a step that fails', () => {
  it('says why, and is done again when asked', () =>
    run(
      Effect.gen(function* () {
        const { library, world } = yield* opened();
        yield* world.press('youtube', 'Break', {
          why: 'This video is private',
        });
        yield* add(library);
        expect((yield* until(library, 'Failed')).status).toEqual({
          _tag: 'Failed',
          step: 'Describe',
          why: 'This video is private',
        });
        yield* world.press('youtube', 'Mend', {});
        yield* library.RetryVideo({ videoId: ONE });
        yield* until(library, 'Ready');
      }),
    ));

  for (const [what, options, why] of [
    ['no sound', { hasSound: false }, 'no sound'],
    ['nobody speaking', { talk: '' }, 'Nobody speaks'],
    ['another language', { youtube: { language: 'de' } }, 'German'],
    [
      'speech that is not English',
      { talk: Array.from({ length: 40 }, () => 'bienen').join(' ') },
      'does not sound like English',
    ],
  ] as const)
    it(`says a video with ${what} cannot be shortened`, () =>
      run(
        Effect.gen(function* () {
          const { library } = yield* opened(options);
          yield* add(library);
          const { status } = yield* until(library, 'Failed');
          expect(status._tag === 'Failed' ? status.why : '').toContain(why);
        }),
      ));
});

describe('ChangeSettings', () => {
  it('cuts again for another amount, and asks Claude nothing', () =>
    run(
      Effect.gen(function* () {
        const { folder, library, world } = yield* opened();
        yield* add(library);
        yield* until(library, 'Ready');
        yield* library.ChangeSettings({
          videoId: ONE,
          settings: { shorten: 'Heavy', summary: true },
        });
        const video = yield* videoWhen(
          library,
          ({ status, short }) =>
            status._tag === 'Ready' && short?.shorten === 'Heavy',
        );
        expect(video.short?.file?.path).toBe(`videos/${ONE}/short-Heavy.mp4`);
        expect(existsSync(join(folder, 'videos', ONE, 'short-Light.mp4'))).toBe(
          false,
        );
        expect(yield* world.asked('editor')).toEqual(['findCuts', 'summarise']);
      }),
    ));

  it('stops the cut it is making, and drops the short video for none', () =>
    run(
      Effect.gen(function* () {
        const { folder, library, world } = yield* opened();
        yield* world.press('media', 'Hold', { call: 'cut' });
        yield* add(library);
        yield* videoWhen(
          library,
          ({ status }) => status._tag === 'Working' && status.step === 'Cut',
        );
        yield* library.ChangeSettings({
          videoId: ONE,
          settings: { shorten: 'None', summary: true },
        });
        expect((yield* until(library, 'Ready')).short).toBeNull();
        expect(
          readdirSync(join(folder, 'videos', ONE)).filter(
            (name) => name.startsWith('short') || name.startsWith('work'),
          ),
        ).toEqual([]);
      }),
    ));
});

describe('DeleteVideo', () => {
  it('stops the work, then removes the files and the video', () =>
    run(
      Effect.gen(function* () {
        const { folder, library, world } = yield* opened();
        yield* world.press('youtube', 'Hold', { call: 'download' });
        yield* add(library);
        yield* until(library, 'Working');
        yield* library.DeleteVideo({ videoId: ONE });
        yield* videoWhen(library, (_, isDeleted) => isDeleted);
        expect(existsSync(join(folder, 'videos', ONE))).toBe(false);
        expect(yield* whyRefused(library.Notes({ videoId: ONE }))).toBe(
          'This video is not in the Library',
        );
        expect(yield* whyRefused(library.DeleteVideo({ videoId: ONE }))).toBe(
          'This video is not in the Library',
        );
        yield* world.press('youtube', 'LetGo', {});
        yield* add(library, { videoId: TWO, link: LINK });
        yield* until(library, 'Ready', TWO);
      }),
    ));
});

describe('Tools', () => {
  it('says what is missing and what to do, and goes on once it is there', () =>
    run(
      Effect.gen(function* () {
        const { library, world } = yield* opened();
        yield* world.press('programs', 'SetTool', {
          tool: 'Claude Code',
          now: 'SignedOut',
        });
        yield* library.CheckTools({});
        const seen = yield* Effect.forkScoped(
          library.Tools({}).pipe(
            Stream.filter(({ tools }) =>
              tools.every(({ state }) => state === 'Ready'),
            ),
            Stream.runHead,
          ),
        );
        yield* world.press('editor', 'LoseTool', {
          tool: 'Claude Code',
          state: 'SignedOut',
        });
        yield* add(library);
        yield* add(library, {
          videoId: TWO,
          link: OTHER_LINK,
          settings: { shorten: 'Fillers', summary: false },
        });
        yield* until(library, 'Ready', TWO);
        const waiting = yield* videoWhen(
          library,
          ({ status }) =>
            status._tag === 'Waiting' && status.step === 'FindCuts',
        );
        expect(waiting.transcript).toBe('Speech');
        yield* world.press('programs', 'SetTool', {
          tool: 'Claude Code',
          now: 'Ready',
        });
        yield* world.press('editor', 'Mend', {});
        yield* library.CheckTools({});
        expect((yield* Fiber.join(seen))._tag).toBe('Some');
        yield* until(library, 'Ready');
      }),
    ));
});

describe('two videos', () => {
  it('download together, and are listened to one at a time', () =>
    run(
      Effect.gen(function* () {
        const { library, world } = yield* opened();
        yield* world.press('youtube', 'Hold', { call: 'download' });
        yield* add(library);
        yield* add(library, { videoId: TWO, link: OTHER_LINK });
        for (const videoId of [ONE, TWO])
          yield* videoWhen(
            library,
            ({ status }) =>
              status._tag === 'Working' && status.step === 'Download',
            videoId,
          );
        yield* world.press('speech', 'Hold', { call: 'hear' });
        yield* world.press('youtube', 'LetGo', {});
        yield* videoWhen(
          library,
          ({ status }) => status._tag === 'Waiting' && status.step === 'Listen',
          TWO,
        );
        yield* Effect.sleep('50 millis');
        expect(yield* world.asked('speech')).toEqual(['hear']);
        yield* world.press('speech', 'LetGo', {});
        yield* until(library, 'Ready');
        yield* until(library, 'Ready', TWO);
      }),
    ));
});

describe('an AI', () => {
  it('keeps a video from its link alone, and reads what was made of it', () =>
    run(
      Effect.gen(function* () {
        const { library, askTool } = yield* opened();
        const added = yield* askTool('add_video', { link: LINK });
        expect(added.structuredContent).toMatchObject({
          youtubeId: 'jNQXAC9IVRw',
          settings: { shorten: 'Normal', summary: true },
        });
        const { videoId } = added.structuredContent as { videoId: string };
        yield* until(library, 'Ready', videoId);
        expect((yield* askTool('list_videos')).structuredContent).toMatchObject(
          { total: 1, rows: [{ videoId, title: 'Keeping bees' }] },
        );
        const said = yield* askTool('read_transcript', { videoId, from: 1 });
        expect(said.structuredContent).toMatchObject({
          lines: [{}, {}, {}],
          next: null,
        });
        expect(
          (yield* askTool('read_summary', { videoId })).structuredContent,
        ).toMatchObject({ overview: 'What you need to keep bees.' });
      }),
    ));

  it('sees only what is meant for it, and is told why it is refused', () =>
    run(
      Effect.gen(function* () {
        const { tools, askTool } = yield* openServer(
          newFolder(),
          makeWorld().layer,
        );
        expect(tools.map(({ name }) => name).sort()).toEqual([
          'add_video',
          'change_settings',
          'delete_video',
          'list_videos',
          'read_summary',
          'read_transcript',
          'retry_video',
          'show_videos',
        ]);
        expect(yield* askTool('read_summary', { videoId: ONE })).toMatchObject({
          isError: true,
          content: [{ text: 'This video is not in the Library' }],
        });
      }),
    ));
});

it('keeps the file of a video as it was made', () =>
  run(
    Effect.gen(function* () {
      const { folder, library } = yield* opened();
      yield* add(library);
      const { original } = yield* until(library, 'Ready');
      expect(readFileSync(join(folder, original!.path), 'utf8')).toBe(
        'the original video',
      );
    }),
  ));
