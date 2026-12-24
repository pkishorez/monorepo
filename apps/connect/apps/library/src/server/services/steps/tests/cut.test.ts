import { execFileSync, spawnSync } from 'node:child_process';
import { copyFileSync } from 'node:fs';
import { NodeServices } from '@effect/platform-node';
import { Effect, Layer } from 'effect';
import { describe, expect, it } from 'vitest';
import { AppData } from '@kestack/connect-sdk/server';
import { FakeWorld } from '@kestack/kabuki/fake';
import type { VideoFacts } from '../../../rpc/library/contract/index.ts';
import { newFolder } from '../../../tests/library.ts';
import { Files } from '../../files/contract/index.ts';
import { filesLayer } from '../../files/real/index.ts';
import { programsLayer } from '../../programs/real/index.ts';
import { Steps } from '../contract/index.ts';
import { stepsLayer } from '../real/index.ts';
import { editor } from '../services/editor/fake/index.ts';
import { mediaLayer } from '../services/media/real/index.ts';
import { speech } from '../services/speech/fake/index.ts';
import { youtube } from '../services/youtube/fake/index.ts';

const hasFfmpeg = spawnSync('ffmpeg', ['-version']).status === 0;

const VIDEO_ID = '11111111-1111-4111-8111-111111111111';

const WORDS = Array.from({ length: 30 }, (_, at) => ({
  start: at * 0.38,
  end: at * 0.38 + (at % 5 === 4 ? 0.36 : 0.2),
  text: at % 5 === 4 ? 'um' : 'bee',
}));

const makeVideo = (picture: number, sound: number) => {
  const file = `${newFolder()}/video.mp4`;
  execFileSync(
    'ffmpeg',
    `-loglevel error -f lavfi -i testsrc=r=30:d=${picture} -f lavfi -i sine=r=44100:d=${sound} -pix_fmt yuv420p ${file}`.split(
      ' ',
    ),
  );
  return file;
};

const factsWith = (original: VideoFacts['original']): VideoFacts => ({
  videoId: VIDEO_ID,
  youtubeId: 'jNQXAC9IVRw',
  addedAt: '2026-12-24T09:00:00.000Z',
  settings: { shorten: 'Fillers', summary: false },
  title: 'Keeping bees',
  channel: null,
  seconds: null,
  language: 'en',
  picture: null,
  original,
  transcript: 'Speech',
  cutsFound: false,
  short: null,
  summary: false,
  notes: 1,
});

const cutShort = (video: string) => {
  const world = FakeWorld.make([youtube(), speech(), editor()]);
  const layer = stepsLayer.pipe(
    Layer.provide([world.layer, Layer.provide(mediaLayer, programsLayer)]),
    Layer.provideMerge(filesLayer),
    Layer.provide(Layer.succeed(AppData)({ folder: newFolder() })),
    Layer.provide(NodeServices.layer),
  );
  return Effect.runPromise(
    Effect.gen(function* () {
      const files = yield* Files;
      const steps = yield* Steps;
      const path = files.path(VIDEO_ID, 'original.mp4');
      yield* files.workFolder(VIDEO_ID);
      yield* files.writeNote(files.path(VIDEO_ID, 'words.json'), {
        words: WORDS,
      });
      copyFileSync(video, files.onDisk(path));
      const facts = factsWith({ path, size: 1, seconds: 10 });
      return yield* steps.run('Cut', facts, () => Effect.void);
    }).pipe(Effect.scoped, Effect.provide(layer)),
  );
};

describe.skipIf(!hasFfmpeg)(
  'the short video, by the real ffmpeg',
  { timeout: 30_000 },
  () => {
    it('ends with the picture when the sound goes on after it', async () => {
      const { short } = await cutShort(makeVideo(10, 11.5));
      expect(short?.file?.seconds).toBeGreaterThan(7);
      expect(short?.file?.seconds).toBeLessThan(9);
    });
  },
);
