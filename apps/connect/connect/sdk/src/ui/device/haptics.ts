import { Context, Effect, FiberSet, Layer } from 'effect';
import { onFeedback } from '@kestack/web-platform/ui/foundations';
import type { Refused } from '../../app-contract/index.ts';
import type { Pattern } from '../../connect/index.ts';
import { ConnectUi, refused } from '../connect-ui.ts';

export type { Pattern };

export class Haptics extends Context.Service<
  Haptics,
  { readonly play: (pattern: Pattern) => Effect.Effect<void, Refused> }
>()('ConnectSdk/ui/Haptics') {}

export const hapticsLayer = Layer.effect(
  Haptics,
  Effect.map(ConnectUi, (connectUi) => ({
    play: (pattern) =>
      connectUi['Haptics.Play']({ pattern }).pipe(Effect.mapError(refused)),
  })),
);

export const feltMomentsLayer = Layer.effectDiscard(
  Effect.gen(function* () {
    const connectUi = yield* ConnectUi;
    const fork = yield* FiberSet.makeRuntime();
    yield* Effect.acquireRelease(
      Effect.sync(() =>
        onFeedback((moment) => {
          fork(Effect.ignore(connectUi['Haptics.Feel']({ moment })));
        }),
      ),
      (stop) => Effect.sync(stop),
    );
  }),
);
