import { app as electron, shell as system } from 'electron';
import { desktopPlugin } from '@kestack/desktop-platform';
import {
  type AccountsPlugin,
  type OpenRequest,
  PLUGIN_NAME,
  PluginError,
} from '../contract/index.ts';

export const SIGN_IN_TIMEOUT = 10 * 60 * 1000;

interface Pending {
  readonly reject: (error: PluginError) => void;
}

export default desktopPlugin<AccountsPlugin>(
  PLUGIN_NAME,
  ({ shell, onOpenUrl, focus }) => {
    let pending: Pending | undefined;
    return {
      app: () =>
        Promise.resolve({
          scheme: shell.id,
          name: shell.name,
          version: electron.getVersion(),
        }),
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
