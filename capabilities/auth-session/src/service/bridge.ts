import {
  platform as here,
  unavailable,
  type Platform,
} from '@kestack/web-platform/capabilities';
import { Effect } from 'effect';
import { type AuthSessionPlugin, reasonOf } from '../plugin/index.ts';
import { AuthSessionError } from './error.ts';
import type { AuthSessionSupport, SheetVia } from './support.ts';

const VIA: Record<Platform['shell'], SheetVia | undefined> = {
  ios: 'ASWebAuthenticationSession',
  android: 'CustomTab',
  desktop: 'SystemBrowser',
  web: undefined,
};

const messageOf = (error: unknown) =>
  error instanceof Error
    ? error.message
    : typeof error === 'string'
      ? error
      : 'The sign-in sheet failed.';

/**
 * `open` over the plugin. A plugin that says it has no sheet after
 * `support` said it has one is a broken build, not a failure the page
 * can act on, so it is a defect.
 */
const open =
  (plugin: AuthSessionPlugin) =>
  (url: string, scheme: string): Effect.Effect<string, AuthSessionError> =>
    Effect.tryPromise({
      try: () => plugin.open({ url, scheme }),
      catch: (error) => error,
    }).pipe(
      Effect.map((result) => result.url),
      Effect.catch((error) => {
        const reason = reasonOf(error);
        return reason === 'Unsupported'
          ? Effect.die(
              new Error(
                `AuthSession said it had a sign-in sheet, then refused to open it: ${messageOf(error)}`,
              ),
            )
          : Effect.fail(
              new AuthSessionError({ reason, message: messageOf(error) }),
            );
      }),
    );

/** The service's members over any raw plugin (web, native, or a test fake), on `on`. */
export const bridge = (plugin: AuthSessionPlugin, on: Platform = here()) => ({
  support: Effect.tryPromise(() => plugin.support()).pipe(
    Effect.map(({ available }) => available),
    Effect.orElseSucceed(() => false),
    Effect.map((available): AuthSessionSupport => {
      const via = VIA[on.shell];
      if (available && via !== undefined)
        return { _tag: 'Sheet', via, open: open(plugin) };
      return unavailable(on.shell === 'web' ? 'Browser' : 'AppLacksPlugin', on);
    }),
  ),
});
