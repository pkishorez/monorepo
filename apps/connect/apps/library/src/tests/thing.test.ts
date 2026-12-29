import { Effect, Layer, Schedule } from 'effect';
import type { Scope } from 'effect';
import { expect, it } from 'vitest';
import { Runtime } from '@kestack/kabuki';
import { Library } from '../ui/actor-library/index.ts';
import { AddVideo } from '../ui/replica/index.ts';
import { layer, world } from './in-page.ts';

const computerId = 'ada-mini';

const addsVideo = (videoId: string, link = 'https://youtu.be/jNQXAC9IVRw') =>
  AddVideo.effect
    .run({
      computerId,
      videoId,
      link,
      addedAt: '2026-12-24T09:00:00.000Z',
      settings: { shorten: 'Light', summary: true },
    })
    .pipe(Effect.retry(Schedule.spaced('20 millis')));

const pressesCard = (videoId: string) =>
  world.control('connect', 'OpenThing', {
    collection: 'Videos',
    id: videoId,
    computerId,
  });

const opensLibrary = Effect.gen(function* () {
  const here = yield* Effect.context<Layer.Success<typeof layer>>();
  const { root } = yield* Runtime.scoped(Library, {
    layer: Layer.succeedContext(here),
  });
  return root;
});

const run = <A, E>(
  test: Effect.Effect<A, E, Layer.Success<typeof layer> | Scope.Scope>,
) =>
  Effect.runPromise(
    test.pipe(
      Effect.timeout('8 seconds'),
      Effect.scoped,
      Effect.provide(layer),
    ),
  );

it.each(['VideoClosed', 'VideoDeleted'] as const)(
  'opens the video of a card, and is back in the list after %s',
  (left) =>
    run(
      Effect.gen(function* () {
        const videoId = crypto.randomUUID();
        yield* addsVideo(videoId);
        const root = yield* opensLibrary;
        yield* pressesCard(videoId);
        const { model } = yield* root.until(({ model }) => model.isVideoOpen);
        expect(model.opened).toEqual({ computerId, videoId });

        root.send(
          left === 'VideoClosed'
            ? { _tag: left }
            : { _tag: left, computerId, videoId },
        );
        const now = yield* root.until(({ data }) => data.thing.value === null);
        expect(now.model.isVideoOpen).toBe(false);
      }),
    ),
);

it('names the video the User opens, and closes it once they go Back', () =>
  run(
    Effect.gen(function* () {
      const videoId = crypto.randomUUID();
      yield* addsVideo(videoId);
      const root = yield* opensLibrary;
      yield* root.until(({ data }) =>
        (data.videos.value ?? []).some(
          ({ read }) =>
            read._tag !== 'Pending' &&
            read.value?.some((one) => one.videoId === videoId),
        ),
      );
      root.send({ _tag: 'VideoOpened', computerId, videoId });
      const { data } = yield* root.until(
        ({ data }) => data.thing.value !== null,
      );
      expect(data.thing.value).toEqual({
        collection: 'Videos',
        id: videoId,
        computerId,
      });
      yield* world.control('connect', 'LeaveThing', {});
      const { model } = yield* root.until(({ model }) => !model.isVideoOpen);
      expect(model.opened).toEqual({ computerId, videoId });
    }),
  ));

it('never takes the User out of a video they opened while the one of the card was awaited', () =>
  run(
    Effect.gen(function* () {
      const [opened, awaited] = [crypto.randomUUID(), crypto.randomUUID()];
      yield* addsVideo(opened);
      const root = yield* opensLibrary;
      yield* pressesCard(awaited);
      yield* root.until(({ data }) => data.thing.value?.id === awaited);
      root.send({ _tag: 'VideoOpened', computerId, videoId: opened });
      yield* addsVideo(awaited, 'https://youtu.be/dQw4w9WgXcQ');
      yield* root.until(({ data }) =>
        (data.videos.value ?? []).some(
          ({ read }) =>
            read._tag !== 'Pending' &&
            read.value?.some(({ videoId }) => videoId === awaited),
        ),
      );
      yield* Effect.sleep('100 millis');
      expect(root.model.opened).toEqual({ computerId, videoId: opened });
    }),
  ));
