import { Cause, Effect, Exit, Layer, RcMap, Semaphore } from 'effect';
import { Videos } from '../contract/index.js';
import type { VideoAsked } from '../contract/index.js';
import { recordVideo } from './record.js';

const KEPT_UNASKED = '10 minutes';
const AT_ONCE = 2;

export const videosLayer = (options: { readonly token: string | null }) =>
  Layer.effect(Videos)(
    Effect.gen(function* () {
      const turns = yield* Semaphore.make(AT_ONCE);
      const videos = yield* RcMap.make({
        lookup: (asked: VideoAsked) =>
          turns.withPermit(recordVideo(options)(asked)),
        idleTimeToLive: KEPT_UNASKED,
      });
      return {
        record: (asked: VideoAsked) =>
          Effect.scoped(RcMap.get(videos, asked)).pipe(
            Effect.onExit((exit) =>
              Exit.isFailure(exit) && !Cause.hasInterrupts(exit.cause)
                ? RcMap.invalidate(videos, asked)
                : Effect.void,
            ),
          ),
      };
    }),
  );
