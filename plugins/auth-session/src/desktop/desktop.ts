import { shell as system } from 'electron';
import { desktopPlugin } from '@kestack/desktop-shell';
import {
  type AuthSessionPlugin,
  type OpenRequest,
  PLUGIN_NAME,
  PluginError,
} from '../contract/index.ts';

/*
 * The desktop version: the system browser is the sheet. `open` hands the
 * URL to the person's default browser, which Google trusts and where they
 * may be signed in already; the sign-in ends on a redirect to the app's
 * scheme, which the operating system hands back to the running app, and
 * `open` succeeds with that URL. The app comes to the front.
 *
 * The shell registers one scheme, its id, so a sign-in asking for another
 * fails at once. A browser tab cannot be watched for closing, so a sign-in
 * left unfinished is cancelled when the next one starts, or after ten
 * minutes.
 */

/** How long a sign-in may take before it counts as cancelled. */
export const SIGN_IN_TIMEOUT = 10 * 60 * 1000;

interface Pending {
  readonly reject: (error: PluginError) => void;
}

export default desktopPlugin<AuthSessionPlugin>(
  PLUGIN_NAME,
  ({ shell, onOpenUrl, focus }) => {
    let pending: Pending | undefined;
    return {
      support: () => Promise.resolve({ available: true }),
      open: ({ url, scheme }: OpenRequest) => {
        if (scheme.toLowerCase() !== shell.id.toLowerCase())
          return Promise.reject(
            new PluginError(
              'Failed',
              `The desktop app is opened on its id, "${shell.id}", not "${scheme}".`,
            ),
          );
        pending?.reject(
          new PluginError('Cancelled', 'Another sign-in started.'),
        );
        return new Promise<{ url: string }>((resolve, reject) => {
          const done = () => {
            stop();
            clearTimeout(timer);
            if (pending === self) pending = undefined;
          };
          const self: Pending = {
            reject: (error) => {
              done();
              reject(error);
            },
          };
          pending = self;
          const stop = onOpenUrl((ended) => {
            done();
            focus();
            resolve({ url: ended });
          });
          const timer = setTimeout(
            () =>
              self.reject(
                new PluginError('Cancelled', 'Sign-in was not finished.'),
              ),
            SIGN_IN_TIMEOUT,
          );
          system
            .openExternal(url)
            .catch((error: unknown) =>
              self.reject(new PluginError('Failed', String(error))),
            );
        });
      },
    };
  },
);
