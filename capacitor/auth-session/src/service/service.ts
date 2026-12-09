import { registerPlugin } from '@capacitor/core';
import { Context, Effect, Layer } from 'effect';
import {
  PLUGIN_NAME,
  type AuthSessionPlugin,
  type Support,
} from '../plugin/index.ts';
import { bridge } from './bridge.ts';
import { AuthSessionError } from './error.ts';

export { AuthSessionError };
export type { Reason, Support } from '../plugin/index.ts';

let registered: AuthSessionPlugin | undefined;

/**
 * Capacitor picks the implementation: ASWebAuthenticationSession on iOS, a
 * Custom Tab on Android, and in a browser the web one, which has no sheet.
 * Registered once, however many times the layer is built.
 */
const plugin = (): AuthSessionPlugin =>
  (registered ??= registerPlugin<AuthSessionPlugin>(PLUGIN_NAME, {
    web: () =>
      import('../web/page/index.ts').then((page) => new page.AuthSessionWeb()),
  }));

/** Sign-in through the operating system's sign-in sheet, in a native app. */
export class AuthSession extends Context.Service<
  AuthSession,
  {
    /** Whether this platform has a sign-in sheet: true in the Android and iOS apps. */
    readonly support: Effect.Effect<Support>;
    /**
     * Opens `url` in the sheet and succeeds with the URL it ends on, once a
     * page redirects to `<scheme>://...`. Fails with `Cancelled` when the
     * person closes it, `Unsupported` in a browser.
     */
    readonly open: (
      url: string,
      scheme: string,
    ) => Effect.Effect<string, AuthSessionError>;
  }
>()('@kestack/capacitor-auth-session/AuthSession') {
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
    Effect.map(AuthSession, (session) => ({
      scheme,
      available: Effect.map(session.support, ({ available }) => available),
      open: (url: string, ended: string) =>
        session
          .open(url, ended)
          .pipe(
            Effect.mapError((error) =>
              error.reason === 'Cancelled'
                ? ('Cancelled' as const)
                : ('Failed' as const),
            ),
          ),
    }));
}
