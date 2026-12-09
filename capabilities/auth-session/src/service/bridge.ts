import { Effect } from 'effect';
import type { AuthSessionPlugin, Support } from '../plugin/index.ts';
import { type AuthSessionError, toAuthSessionError } from './error.ts';

/** The service's members over any raw plugin: web, native, or a test fake. */
export const bridge = (plugin: AuthSessionPlugin) => ({
  support: Effect.tryPromise(() => plugin.support()).pipe(
    Effect.map((support): Support => ({ available: support.available })),
    Effect.orElseSucceed((): Support => ({ available: false })),
  ),

  open: (
    url: string,
    scheme: string,
  ): Effect.Effect<string, AuthSessionError> =>
    Effect.tryPromise({
      try: () => plugin.open({ url, scheme }),
      catch: toAuthSessionError,
    }).pipe(Effect.map((result) => result.url)),
});
