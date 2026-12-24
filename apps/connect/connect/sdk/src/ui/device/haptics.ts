import { Context, Effect, Layer } from 'effect';
import type { Refused } from '../../app-contract/index.ts';
import type { Pattern } from '../../connect/index.ts';
import { CloudUi, refused } from '../cloud-ui.ts';

export type { Pattern };

export class Haptics extends Context.Service<
  Haptics,
  { readonly play: (pattern: Pattern) => Effect.Effect<void, Refused> }
>()('ConnectSdk/ui/Haptics') {}

export const hapticsLayer = Layer.effect(
  Haptics,
  Effect.map(CloudUi, (cloudUi) => ({
    play: (pattern) =>
      cloudUi.PlayHaptic({ pattern }).pipe(Effect.mapError(refused)),
  })),
);
