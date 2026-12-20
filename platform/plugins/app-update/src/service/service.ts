import { hasNativeVersion, plugin } from '@kestack/web-platform/plugins';
import {
  AppUpdate,
  AppUpdateError,
  StoreCheck,
} from '@kestack/web-platform/app-update';
import { Effect, Layer } from 'effect';
import {
  type AppUpdatePlugin,
  type NativeCheck,
  PLUGIN_NAME,
} from '../contract/index.ts';

const NONE = 'There is no native app around this page.';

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
  native: AppUpdatePlugin | null,
): AppUpdate['Service'] =>
  native === null
    ? {
        available: false,
        info: Effect.fail(new AppUpdateError({ why: NONE })),
        check: Effect.succeed(StoreCheck.NotFromStore()),
        openStore: Effect.fail(new AppUpdateError({ why: NONE })),
      }
    : {
        available: true,
        info: asked('The app did not say what it is.', () => native.info()),
        check: Effect.map(
          asked('The store did not answer.', () => native.check()),
          storeCheckOf,
        ),
        openStore: asked('The store did not open.', () => native.openStore()),
      };

export const appUpdateLayer: Layer.Layer<AppUpdate> = Layer.sync(
  AppUpdate,
  () =>
    appUpdateOver(
      hasNativeVersion(PLUGIN_NAME)
        ? plugin<AppUpdatePlugin>(PLUGIN_NAME, {
            web: () => Promise.reject(new Error(NONE)),
          })
        : null,
    ),
);
