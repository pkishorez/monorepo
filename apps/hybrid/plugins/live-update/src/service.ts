import {
  hasNativeVersion,
  plugin as pluginFor,
  unavailable,
  type Unavailable,
} from '@kestack/web-platform/plugins';
import { Context, Effect, Layer, Schema } from 'effect';
import {
  PLUGIN_NAME,
  type LiveUpdatePlugin,
  type Permission,
  type Timer,
} from './plugin.ts';

/** The Live Update could not be started or ended. */
export class LiveUpdateError extends Schema.TaggedError<LiveUpdateError>()(
  'LiveUpdateError',
  { message: Schema.String },
) {}

/** In the Android app, allowed to notify: the timer can show. */
export interface Ready {
  readonly _tag: 'Ready';
  readonly start: (timer: Timer) => Effect.Effect<void, LiveUpdateError>;
  readonly end: Effect.Effect<void, LiveUpdateError>;
}

/** In the Android app, not asked yet: `request` shows Android's prompt, and answers the support after it. */
export interface NeedsPermission {
  readonly _tag: 'NeedsPermission';
  readonly request: Effect.Effect<LiveUpdateSupport>;
}

/** In the Android app, but the person turned Hybrid's notifications off. */
export interface Denied {
  readonly _tag: 'Denied';
}

/** What a Live Update can do where the page runs: only the Android app has one. */
export type LiveUpdateSupport =
  | Ready
  | NeedsPermission
  | Denied
  | Unavailable<'AndroidAppOnly'>;

const attempt = <A>(run: () => Promise<A>) =>
  Effect.tryPromise({
    try: run,
    catch: (error) =>
      new LiveUpdateError({
        message: error instanceof Error ? error.message : String(error),
      }),
  });

const answered = (
  update: LiveUpdatePlugin,
  permission: Permission,
): LiveUpdateSupport => {
  if (permission === 'denied') return { _tag: 'Denied' };
  if (permission === 'prompt')
    return {
      _tag: 'NeedsPermission',
      request: attempt(() => update.requestPermission()).pipe(
        Effect.map((answer) => answered(update, answer.permission)),
        Effect.orElseSucceed((): LiveUpdateSupport => ({ _tag: 'Denied' })),
      ),
    };
  return {
    _tag: 'Ready',
    start: (timer) => attempt(() => update.start(timer)),
    end: attempt(() => update.end()),
  };
};

/** The support union, from whether the app carries the plugin, and the plugin to ask when it does. */
export const supportOf = (
  native: boolean,
  plugin: () => LiveUpdatePlugin,
): Effect.Effect<LiveUpdateSupport> => {
  if (!native) return Effect.succeed(unavailable('AndroidAppOnly'));
  const update = plugin();
  return attempt(() => update.support()).pipe(
    Effect.map(({ permission }) => answered(update, permission)),
    Effect.orElseSucceed((): LiveUpdateSupport => ({ _tag: 'Denied' })),
  );
};

const plugin = () =>
  pluginFor<LiveUpdatePlugin>(PLUGIN_NAME, {
    web: () =>
      Promise.reject(new Error('Live Updates run only in the Android app.')),
  });

/** A timer as an ongoing notification Android counts down: the Android app's own. */
export class LiveUpdate extends Context.Service<
  LiveUpdate,
  { readonly support: Effect.Effect<LiveUpdateSupport> }
>()('@hybrid/live-update/LiveUpdate') {
  static readonly layer: Layer.Layer<LiveUpdate> = Layer.sync(
    LiveUpdate,
    () => ({
      support: Effect.suspend(() =>
        supportOf(hasNativeVersion(PLUGIN_NAME), plugin),
      ),
    }),
  );
}
