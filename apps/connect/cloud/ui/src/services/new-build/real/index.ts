import { Effect, Layer, Stream } from 'effect';
import { WebUpdate } from '@kestack/plugin-web-update';
import { NewBuild } from '../contract/index.ts';

export const deviceNewBuildLayer = Layer.effect(NewBuild)(
  Effect.map(WebUpdate, (web) =>
    web._tag === 'Unavailable'
      ? { isReady: Stream.succeed(false), take: Effect.void }
      : {
          isReady: web.status.pipe(
            Stream.map(({ _tag }) => _tag === 'Downloaded'),
            Stream.changes,
          ),
          take: Effect.ignore(web.switchToNew, { log: true }),
        },
  ),
).pipe(Layer.provide(WebUpdate.layer));
