import { Effect, Layer, Queue, Stream } from 'effect';
import type { SlidesBridge } from '../../../../../desktop/bridge.ts';
import { Sources } from '../contract/index.ts';

export const sourcesLayer = (bridge: SlidesBridge) =>
  Layer.succeed(Sources)({
    list: Effect.promise(() => bridge.sources()),
    permission: Effect.promise(() => bridge.permission()),
    openSettings: Effect.promise(() => bridge.openSettings()),
    focus: Stream.callback((queue) =>
      Effect.acquireRelease(
        Effect.sync(() =>
          bridge.onFocus((focus) => Queue.offerUnsafe(queue, focus)),
        ),
        (stop) => Effect.sync(stop),
      ),
    ),
  });
