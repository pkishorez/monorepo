import { Context, Effect, Layer } from 'effect';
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
