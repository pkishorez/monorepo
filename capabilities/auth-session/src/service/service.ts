import { plugin as pluginFor } from '@kestack/web-platform/capabilities';
import { Context, Effect, Layer } from 'effect';
import { PLUGIN_NAME, type AuthSessionPlugin } from '../plugin/index.ts';
import { bridge } from './bridge.ts';
import type { AuthSessionSupport } from './support.ts';

/**
 * The raw plugin for where the page runs: ASWebAuthenticationSession on
 * iOS, a Custom Tab on Android, the system browser from the desktop shell,
 * and in a browser the web one, which has no sheet.
 */
const plugin = (): AuthSessionPlugin =>
  pluginFor<AuthSessionPlugin>(PLUGIN_NAME, {
    web: () =>
      import('../web/page/index.ts').then((page) => new page.AuthSessionWeb()),
  });

/** Sign-in through the operating system's sign-in sheet, in a native app. */
export class AuthSession extends Context.Service<
  AuthSession,
  {
    /**
     * What sign-in can do here: a `Sheet` to `open` in the apps, or
     * `Unavailable` and why, as in a browser.
     */
    readonly support: Effect.Effect<AuthSessionSupport>;
  }
>()('@kestack/capability-auth-session/AuthSession') {
  static readonly layer: Layer.Layer<AuthSession> = Layer.sync(
    AuthSession,
    () => bridge(plugin()),
  );

  /**
   * This service in the shape of auth-toolkit's `SignInSheet`, for
   * `browser({ url, sheet })`: `scheme` is the one the app is opened with
   * when sign-in ends, which the Auth Worker lists in `nativeSchemes`.
   */
  static readonly signInSheet = (scheme: string) =>
    Effect.map(AuthSession, ({ support }) => ({
      scheme,
      available: Effect.map(support, ({ _tag }) => _tag === 'Sheet'),
      open: (url: string, ended: string) =>
        Effect.flatMap(support, (here) =>
          here._tag === 'Sheet'
            ? here
                .open(url, ended)
                .pipe(Effect.mapError(({ reason }) => reason))
            : Effect.die(
                new Error(
                  `auth-toolkit opened a sign-in sheet where there is none (${here.reason}).`,
                ),
              ),
        ),
    }));
}
