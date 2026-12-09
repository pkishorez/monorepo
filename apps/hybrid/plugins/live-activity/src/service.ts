import {
  hasNativeVersion,
  plugin as pluginFor,
  unavailable,
  type Unavailable,
} from '@kestack/web-platform/plugins';
import { Context, Effect, Layer, Schema } from 'effect';
import { PLUGIN_NAME, type LiveActivityPlugin, type Timer } from './plugin.ts';

/** The Live Activity could not be started or ended. */
export class LiveActivityError extends Schema.TaggedError<LiveActivityError>()(
  'LiveActivityError',
  { message: Schema.String },
) {}

/** In the iOS app, with Live Activities on: the timer can show. */
export interface Ready {
  readonly _tag: 'Ready';
  readonly start: (timer: Timer) => Effect.Effect<void, LiveActivityError>;
  readonly end: Effect.Effect<void, LiveActivityError>;
}

/** In the iOS app, but the person turned Live Activities off for Hybrid, in Settings. */
export interface TurnedOff {
  readonly _tag: 'TurnedOff';
}

/** What a Live Activity can do where the page runs: only the iOS app, from iOS 16.2, has one. */
export type LiveActivitySupport =
  | Ready
  | TurnedOff
  | Unavailable<'IosAppOnly' | 'IosTooOld'>;

const attempt = <A>(run: () => Promise<A>) =>
  Effect.tryPromise({
    try: run,
    catch: (error) =>
      new LiveActivityError({
        message: error instanceof Error ? error.message : String(error),
      }),
  });

/** The support union, from whether the app carries the plugin, and the plugin to ask when it does. */
export const supportOf = (
  native: boolean,
  plugin: () => LiveActivityPlugin,
): Effect.Effect<LiveActivitySupport> => {
  if (!native) return Effect.succeed(unavailable('IosAppOnly'));
  const activity = plugin();
  return attempt(() => activity.support()).pipe(
    Effect.map(({ enabled, tooOld }): LiveActivitySupport => {
      if (tooOld === true) return unavailable('IosTooOld');
      if (!enabled) return { _tag: 'TurnedOff' };
      return {
        _tag: 'Ready',
        start: (timer) => attempt(() => activity.start(timer)),
        end: attempt(() => activity.end()),
      };
    }),
    Effect.orElseSucceed((): LiveActivitySupport => ({ _tag: 'TurnedOff' })),
  );
};

const plugin = () =>
  pluginFor<LiveActivityPlugin>(PLUGIN_NAME, {
    web: () =>
      Promise.reject(new Error('Live Activities run only in the iOS app.')),
  });

/** A timer in the Dynamic Island and on the Lock Screen: the iOS app's own. */
export class LiveActivity extends Context.Service<
  LiveActivity,
  { readonly support: Effect.Effect<LiveActivitySupport> }
>()('@hybrid/live-activity/LiveActivity') {
  static readonly layer: Layer.Layer<LiveActivity> = Layer.sync(
    LiveActivity,
    () => ({
      support: Effect.suspend(() =>
        supportOf(hasNativeVersion(PLUGIN_NAME), plugin),
      ),
    }),
  );
}
