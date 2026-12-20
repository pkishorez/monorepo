import {
  hasNativeVersion,
  plugin as pluginFor,
  unavailable,
  type Unavailable,
} from '@kestack/web-platform/plugins';
import { Context, Effect, Layer, Schema } from 'effect';
import { PLUGIN_NAME, type LiveActivityPlugin, type Timer } from './plugin.ts';

export class LiveActivityError extends Schema.TaggedError<LiveActivityError>()(
  'LiveActivityError',
  { message: Schema.String },
) {}

export interface Ready {
  readonly _tag: 'Ready';
  readonly start: (timer: Timer) => Effect.Effect<void, LiveActivityError>;
  readonly end: Effect.Effect<void, LiveActivityError>;
}

export interface TurnedOff {
  readonly _tag: 'TurnedOff';
}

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
