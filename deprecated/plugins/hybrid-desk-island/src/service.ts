import {
  hasNativeVersion,
  plugin as pluginFor,
  unavailable,
  type Unavailable,
} from '@kestack/web-platform/plugins';
import { Context, Effect, Layer, Schema } from 'effect';
import { PLUGIN_NAME, type DeskIslandPlugin, type Timer } from './plugin.ts';

export class DeskIslandError extends Schema.TaggedError<DeskIslandError>()(
  'DeskIslandError',
  { message: Schema.String },
) {}

export interface Ready {
  readonly _tag: 'Ready';
  readonly start: (timer: Timer) => Effect.Effect<void, DeskIslandError>;
  readonly end: Effect.Effect<void, DeskIslandError>;
}

export type DeskIslandSupport = Ready | Unavailable<'DesktopAppOnly'>;

const attempt = (run: () => Promise<void>) =>
  Effect.tryPromise({
    try: run,
    catch: (error) =>
      new DeskIslandError({
        message: error instanceof Error ? error.message : String(error),
      }),
  });

export const supportOf = (
  native: boolean,
  plugin: () => DeskIslandPlugin,
): DeskIslandSupport => {
  if (!native) return unavailable('DesktopAppOnly');
  const island = plugin();
  return {
    _tag: 'Ready',
    start: (timer) => attempt(() => island.start(timer)),
    end: attempt(() => island.end()),
  };
};

const plugin = () =>
  pluginFor<DeskIslandPlugin>(PLUGIN_NAME, {
    web: () =>
      Promise.reject(
        new Error('The desk island runs only in the desktop app.'),
      ),
  });

export class DeskIsland extends Context.Service<
  DeskIsland,
  { readonly support: Effect.Effect<DeskIslandSupport> }
>()('@hybrid/desk-island/DeskIsland') {
  static readonly layer: Layer.Layer<DeskIsland> = Layer.sync(
    DeskIsland,
    () => ({
      support: Effect.sync(() =>
        supportOf(hasNativeVersion(PLUGIN_NAME), plugin),
      ),
    }),
  );
}
