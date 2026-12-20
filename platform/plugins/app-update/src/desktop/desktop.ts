import { app, shell as system } from 'electron';
import { desktopPlugin } from '@kestack/desktop-platform';
import { type AppUpdatePlugin, PLUGIN_NAME } from '../contract/index.ts';

export default desktopPlugin<AppUpdatePlugin>(
  PLUGIN_NAME,
  ({ shell, carried }) => ({
    info: () =>
      Promise.resolve({
        version: app.getVersion(),
        build: String(shell.desktop.build),
        channel: app.isPackaged ? 'Store' : 'Development',
        plugins: carried,
      }),
    check: () => Promise.resolve({ state: 'NotFromStore' }),
    openStore: () =>
      shell.desktop.updateUrl === undefined
        ? Promise.reject(new Error('This app names no download page.'))
        : system.openExternal(shell.desktop.updateUrl),
  }),
);
