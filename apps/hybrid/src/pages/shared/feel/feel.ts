import type { Stream } from 'effect';
import { Context, Schema, type Effect } from 'effect';

export const PRESSES = ['Sink', 'Lift'] as const;

export const SOUNDS = ['Off', 'Soft', 'Softer', 'Softest'] as const;

export const Settings = Schema.Struct({
  press: Schema.Literals(PRESSES),
  sound: Schema.Literals(SOUNDS),
  isTapping: Schema.Boolean,
});

export type Settings = typeof Settings.Type;

export class Feel extends Context.Service<
  Feel,
  {
    readonly settings: Stream.Stream<Settings>;
    readonly choose: (settings: Settings) => Effect.Effect<void>;
  }
>()('Hybrid/capability/Feel') {}
