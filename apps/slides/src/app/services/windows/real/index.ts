import { Effect, Layer, Queue, Stream } from 'effect';
import type { SlidesBridge } from '../../../../../desktop/bridge.ts';
import { Windows } from '../contract/index.ts';

export const windowsLayer = (bridge: SlidesBridge) =>
  Layer.succeed(Windows)({
    openControl: (deck) => Effect.promise(() => bridge.openControl(deck)),
    openStage: (deck) => Effect.promise(() => bridge.openStage(deck)),
    closeStage: Effect.promise(() => bridge.closeStage()),
    fitStage: (size) => Effect.promise(() => bridge.fitStage(size)),
    moveStage: (point) => Effect.sync(() => bridge.moveStage(point)),
    openLibrary: Effect.promise(() => bridge.openLibrary()),
    pinStage: (onTop) => Effect.promise(() => bridge.pinStage(onTop)),
    showStage: (visible) => Effect.promise(() => bridge.showStage(visible)),
    describeStage: (menu) => Effect.promise(() => bridge.describeStage(menu)),
    stagePicks: Stream.callback((queue) =>
      Effect.acquireRelease(
        Effect.sync(() =>
          bridge.onStagePick((pick) => Queue.offerUnsafe(queue, pick)),
        ),
        (stop) => Effect.sync(stop),
      ),
    ),
    stageOpen: Stream.callback((queue) =>
      Effect.acquireRelease(
        Effect.sync(() =>
          bridge.onStageOpen((open) => Queue.offerUnsafe(queue, open)),
        ),
        (stop) => Effect.sync(stop),
      ),
    ),
  });
