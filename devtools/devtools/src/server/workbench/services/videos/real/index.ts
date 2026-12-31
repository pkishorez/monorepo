import { Effect, Exit, Layer, RcMap } from 'effect';
import { Videos } from '../contract/index.js';
import type { VideoAsked } from '../contract/index.js';
import { recordVideo } from './record.js';

const KEPT_UNASKED = '10 minutes';

export const videosLayer = (options: { readonly token: string | null }) =>
  Layer.effect(Videos)(
    Effect.gen(function* () {
      const videos = yield* RcMap.make({
        lookup: recordVideo(options),
        idleTimeToLive: KEPT_UNASKED,
      });
      return {
        record: (asked: VideoAsked) =>
          Effect.scoped(RcMap.get(videos, asked)).pipe(
            Effect.onExit((exit) =>
              Exit.hasInterrupts(exit)
                ? Effect.void
                : RcMap.invalidate(videos, asked),
            ),
          ),
      };
    }),
  );
