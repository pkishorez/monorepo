import { Schema, type Effect, type Stream } from 'effect';
import type { Unavailable } from '@kestack/web-platform/plugins';

export const SharedLink = Schema.Struct({
  id: Schema.String,
  url: Schema.String,
  at: Schema.Number,
});
export type SharedLink = typeof SharedLink.Type;

export interface Receives {
  readonly _tag: 'Receives';
  readonly via: 'ShareExtension' | 'SendIntent';
  readonly waiting: Effect.Effect<ReadonlyArray<SharedLink>>;
  readonly taken: (id: string) => Effect.Effect<void>;
  readonly received: Stream.Stream<SharedLink>;
}

export type NoShareTarget = Unavailable<
  'Browser' | 'DesktopApp' | 'AppLacksPlugin'
>;

export type ShareTargetSupport = Receives | NoShareTarget;
