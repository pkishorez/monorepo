import { plugin as pluginFor } from '@kestack/web-platform/plugins';
import { Context, Effect, Layer } from 'effect';
import { PLUGIN_NAME, type AuthSessionPlugin } from '../contract/index.ts';
import { bridge } from './bridge.ts';
import type { AuthSessionSupport } from './support.ts';

const plugin = (): AuthSessionPlugin =>
  pluginFor<AuthSessionPlugin>(PLUGIN_NAME, {
    web: () =>
      import('./browser/index.ts').then((page) => new page.AuthSessionWeb()),
  });

export class AuthSession extends Context.Service<
  AuthSession,
  {
    readonly support: Effect.Effect<AuthSessionSupport>;
  }
>()('@kestack/plugin-auth-session/AuthSession') {
  static readonly layer: Layer.Layer<AuthSession> = Layer.sync(
    AuthSession,
    () => bridge(plugin()),
  );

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
