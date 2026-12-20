import { nativePlugin, platform } from '@kestack/web-platform/plugins';
import { Context, Effect, Layer, Option } from 'effect';
import {
  type AppUpdatePlugin,
  type NativeCheck,
  PLUGIN_NAME,
} from '../contract/index.ts';
import {
  AppUpdateError,
  type AppUpdateService,
  StoreCheck,
} from './app-update.ts';

const asked = <A>(why: string, run: () => Promise<A>) =>
  Effect.tryPromise({
    try: run,
    catch: (error) =>
      new AppUpdateError({
        why:
          error instanceof Error && error.message !== '' ? error.message : why,
      }),
  });

const storeCheckOf = (answer: NativeCheck): StoreCheck => {
  switch (answer.state) {
    case 'UpdateAvailable':
      return StoreCheck.UpdateAvailable({ version: answer.version });
    case 'UpToDate':
      return StoreCheck.UpToDate();
    case 'NotFromStore':
      return StoreCheck.NotFromStore();
  }
};

export const appUpdateOver = (
  native: Option.Option<AppUpdatePlugin>,
): AppUpdateService =>
  Option.match(native, {
    onNone: () => {
      const { _tag } = platform();
      return {
        _tag: 'Unavailable' as const,
        reason:
          _tag === 'Browser' || _tag === 'Pwa'
            ? ('Browser' as const)
            : ('AppLacksPlugin' as const),
      };
    },
    onSome: (plugin) => ({
      _tag: 'Available' as const,
      info: asked('The app did not say what it is.', () => plugin.info()),
      check: Effect.map(
        asked('The store did not answer.', () => plugin.check()),
        storeCheckOf,
      ),
      openStore: asked('The store did not open.', () => plugin.openStore()),
    }),
  });

export class AppUpdate extends Context.Service<AppUpdate, AppUpdateService>()(
  '@kestack/plugin-app-update/AppUpdate',
) {
  static readonly layer: Layer.Layer<AppUpdate> = Layer.sync(AppUpdate, () =>
    appUpdateOver(nativePlugin<AppUpdatePlugin>(PLUGIN_NAME)),
  );
}
