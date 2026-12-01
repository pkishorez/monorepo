import { Effect } from 'effect';
import { describe, expect, it } from 'vitest';
import { found, run } from '@kestack/connect/plugin/testing';
import { idsOf, KEY, listed, listOf, mountVideo, screenOf } from './world.ts';

describe('video', () => {
  it(
    'lists every video the Instance has, and its Setup, saved on this device',
    () =>
      run(
        Effect.gen(function* () {
          const mounted = yield* mountVideo();
          const list = yield* listed(mounted);
          const shown = yield* list.until(
            ({ data }: any) => idsOf(data.videos.value).length === 5,
          );
          expect(idsOf(shown.data.videos.value)).toContain('seedDone001');
          const setup = yield* list.until(({ data }: any) =>
            idsOf(data.setups.value).includes('ready'),
          );
          expect(idsOf(setup.data.setups.value).toSorted()).toEqual([
            'claude',
            'cookies',
            'ffmpeg',
            'ffprobe',
            'ready',
            'speech-model',
            'speech-runtime',
            'yt-dlp',
          ]);
        }),
      ),
    20_000,
  );

  it(
    'opens a video as its own page above the list, and goes back to the list',
    () =>
      run(
        Effect.gen(function* () {
          const mounted = yield* mountVideo();
          const list = yield* listed(mounted);
          list.send({
            _tag: 'Picked',
            key: KEY,
            id: 'seedDone001',
            replace: false,
          });
          const screen = yield* screenOf(mounted);
          expect(screen.model).toMatchObject({ key: KEY, id: 'seedDone001' });
          const shown = yield* screen.until(
            ({ data }: any) => idsOf(data.video.value).length === 1,
          );
          expect(idsOf(shown.data.video.value)).toEqual(['seedDone001']);

          screen.send({ _tag: 'UpAsked' });
          yield* listOf(mounted);
        }),
      ),
    20_000,
  );

  it(
    'leaves the Plugin from the list, and opens an Instance’s Status Page',
    () =>
      run(
        Effect.gen(function* () {
          const mounted = yield* mountVideo();
          const list = yield* listed(mounted);
          list.send({ _tag: 'UpAsked' });
          list.send({
            _tag: 'StatusAsked',
            computer: 'ada',
            instance: 'default',
          });
          yield* found(() => (mounted.moved.length === 2 ? true : null));
          expect(mounted.moved).toEqual([
            { _tag: 'Home' },
            {
              _tag: 'Status',
              plugin: 'video',
              at: { computer: 'ada', name: 'default' },
            },
          ]);
        }),
      ),
    20_000,
  );
});
