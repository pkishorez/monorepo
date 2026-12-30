import type { Stream } from 'effect';
import { Context, Effect, Option, Schema } from 'effect';

const KEPT_AT = 'hybrid:feel';

export const Settings = Schema.Struct({
  haptics: Schema.Boolean,
  sounds: Schema.Boolean,
});

export type Settings = typeof Settings.Type;

export const DEFAULTS: Settings = { haptics: true, sounds: false };

const Kept = Schema.fromJsonString(Settings);

export const readSettings: Effect.Effect<Settings> = Effect.try(() =>
  localStorage.getItem(KEPT_AT),
).pipe(
  Effect.flatMap(Schema.decodeUnknownEffect(Kept)),
  Effect.option,
  Effect.map(Option.getOrElse(() => DEFAULTS)),
);

export const hapticsOn = Effect.map(readSettings, ({ haptics }) => haptics);

export const keepSettings = (settings: Settings): Effect.Effect<void> =>
  Effect.ignore(
    Effect.try(() =>
      localStorage.setItem(KEPT_AT, Schema.encodeSync(Kept)(settings)),
    ),
  );

export class Feel extends Context.Service<
  Feel,
  {
    readonly settings: Stream.Stream<Settings>;
    readonly choose: (settings: Settings) => Effect.Effect<void>;
  }
>()('Hybrid/capability/Feel') {}
