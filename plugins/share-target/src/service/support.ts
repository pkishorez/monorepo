import { Schema, type Effect, type Stream } from 'effect';
import type { Unavailable } from '@kestack/web-platform/plugins';

/** One link another app shared to this one. */
export const SharedLink = Schema.Struct({
  id: Schema.String,
  url: Schema.String,
  at: Schema.Number,
});
export type SharedLink = typeof SharedLink.Type;

/** This app is one other apps can share a link to, by `via`. */
export interface Receives {
  readonly _tag: 'Receives';
  readonly via: 'ShareExtension' | 'SendIntent';
  /** Every link shared and not yet taken, oldest first. */
  readonly waiting: Effect.Effect<ReadonlyArray<SharedLink>>;
  /** Forgets a link once the app has it. */
  readonly taken: (id: string) => Effect.Effect<void>;
  /** Each link as it is shared while the app runs. */
  readonly received: Stream.Stream<SharedLink>;
}

/**
 * `Browser`: a web page, which no app shares to. `DesktopApp`: the desktop
 * shell, which has no share target. `AppLacksPlugin`: an app built without
 * this plugin's native code.
 */
export type NoShareTarget = Unavailable<
  'Browser' | 'DesktopApp' | 'AppLacksPlugin'
>;

export type ShareTargetSupport = Receives | NoShareTarget;
