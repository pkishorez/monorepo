import { Effect, Schedule } from 'effect';
import { expect, it } from 'vitest';
import { layer, world } from './in-page.ts';
import {
  AddVideo,
  DeleteVideo,
  Picture,
  Positions,
  PositionsOn,
  VideoList,
  VideoNotes,
} from '../ui/replica/index.ts';

const computerId = 'ada-mini';

const videoId = '0b6c7d1e-2f4a-4c1b-9d3e-5a6b7c8d9e0f';

const one = { computerId, videoId };

const readVideo = Effect.map(
  VideoList.effect.snapshot({ computerId }),
  (read) => (read._tag === 'Pending' ? undefined : read.value?.[0]),
);

const readHeld = (path: string) =>
  Effect.map(
    Effect.all([
      VideoNotes.effect.snapshot(one),
      Picture.effect.snapshot({ computerId, path }),
      PositionsOn.effect.snapshot({ computerId }),
    ]),
    ([notes, picture, positions]) => ({
      notes: notes._tag !== 'Pending' && notes.value !== null,
      picture: picture._tag !== 'Pending' && picture.value !== null,
      positions:
        positions._tag === 'Pending' ? 0 : (positions.value?.length ?? 0),
    }),
  );

it('leaves nothing of a video on this device once it is deleted', () =>
  Effect.runPromise(
    Effect.gen(function* () {
      yield* AddVideo.effect
        .run({
          ...one,
          link: 'https://youtu.be/jNQXAC9IVRw',
          addedAt: '2026-12-24T09:00:00.000Z',
          settings: { shorten: 'Light', summary: true },
        })
        .pipe(Effect.retry(Schedule.spaced('20 millis')));
      const { picture } = yield* readVideo.pipe(
        Effect.flatMap((row) =>
          row?.status._tag === 'Ready'
            ? Effect.succeed(row)
            : Effect.fail('It is not ready yet'),
        ),
        Effect.retry(Schedule.spaced('20 millis')),
      );
      const path = picture ?? '';
      yield* VideoNotes.effect.prefetch(one);
      yield* Picture.effect.prefetch({ computerId, path });
      yield* Positions.effect.upsert({ computerId }, [{ videoId, time: 12 }]);
      expect(yield* readHeld(path)).toEqual({
        notes: true,
        picture: true,
        positions: 1,
      });

      yield* DeleteVideo.effect.run(one);
      yield* world.control('connect', 'GoAway', { computerId });
      expect(yield* readHeld(path)).toEqual({
        notes: false,
        picture: false,
        positions: 0,
      });
    }).pipe(Effect.scoped, Effect.provide(layer)),
  ));
