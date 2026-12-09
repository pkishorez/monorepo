import { join, resolve } from 'node:path';
import {
  app,
  BrowserWindow,
  ipcMain,
  session,
  shell as system,
  type WebContents,
} from 'electron';
import type { ShellConfig } from '@kestack/web-platform/shell/config';
import type { DesktopPlugin } from '../../plugin/index.ts';
import {
  ARGUMENT,
  CALL,
  EVENT,
  type ShellArgument,
} from '../channels/index.ts';
import { appLinks } from './links.ts';
import { offlinePage } from './offline.ts';
import { desktopOs, pluginHost } from './plugins.ts';

/*
 * The desktop shell: one window on the live site, as a browser tab would
 * be, with the app's capabilities in its main process.
 *
 * 1. App      named and kept by its id (its folder, its one instance, its
 *             scheme), so every app made with this shell is its own.
 * 2. Window   the site in the default session, which is kept on disk, so
 *             its service worker, caches and cookies outlive a restart.
 *             Contexts are isolated and sandboxed; the preload script
 *             gives the page `kestackShell` and nothing else.
 * 3. Bridge   the page's calls to the plugins, answered only for the
 *             site's own origin.
 * 4. Guard    the window stays on the site: any other link opens in the
 *             system browser, and only the site is granted permissions.
 * 5. Offline  the shell's own page when the site cannot be reached and
 *             its service worker has nothing yet.
 *
 * On macOS, closing the window leaves the app running, as Mac apps do, so
 * work in the main process (a download) goes on; the Dock icon opens the
 * window again.
 */

export interface StartOptions {
  readonly shell: ShellConfig;
  /** The live site this build loads: the config's `url` unless the build was pointed elsewhere. */
  readonly url: string;
  /** The desktop versions of the app's capabilities. */
  readonly plugins: ReadonlyArray<DesktopPlugin>;
  /** The bundled preload script. */
  readonly preload: string;
}

/** Network failures that mean the site cannot be reached, rather than a page that failed. */
const UNREACHABLE = new Set([
  -21, // NETWORK_CHANGED
  -100, // CONNECTION_CLOSED
  -101, // CONNECTION_RESET
  -102, // CONNECTION_REFUSED
  -104, // CONNECTION_FAILED
  -105, // NAME_NOT_RESOLVED
  -106, // INTERNET_DISCONNECTED
  -109, // ADDRESS_UNREACHABLE
  -118, // CONNECTION_TIMED_OUT
  -137, // NAME_RESOLUTION_FAILED
]);

const isWeb = (url: string) => /^https?:/i.test(url);

/** Starts the desktop shell: call once, from the bundled main script. */
export const start = ({ shell, url, plugins, preload }: StartOptions) => {
  const origin = new URL(url).origin;
  const sameSite = (target: string) => {
    try {
      return new URL(target).origin === origin;
    } catch {
      return false;
    }
  };

  // 1. The app.
  app.setName(shell.name);
  app.setPath('userData', join(app.getPath('appData'), shell.id));
  if (!app.requestSingleInstanceLock()) {
    app.quit();
    return;
  }
  const links = appLinks(shell.id);
  if (app.isPackaged || process.platform === 'darwin')
    app.setAsDefaultProtocolClient(shell.id);
  else
    app.setAsDefaultProtocolClient(shell.id, process.execPath, [
      resolve(process.argv[1] ?? '.'),
    ]);
  links.fromArgs(process.argv);

  let window: BrowserWindow | undefined;
  const focus = () => {
    if (!app.isReady()) return;
    if (window === undefined || window.isDestroyed()) return void open();
    if (window.isMinimized()) window.restore();
    window.show();
    window.focus();
  };
  app.on('open-url', (event, link) => {
    event.preventDefault();
    links.open(link);
  });
  app.on('second-instance', (_event, args) => {
    links.fromArgs(args);
    focus();
  });

  // 3. The bridge.
  const pages = () =>
    BrowserWindow.getAllWindows()
      .map((each) => each.webContents)
      .filter((contents: WebContents) => sameSite(contents.getURL()));
  let host: ReturnType<typeof pluginHost> | undefined;
  const os = desktopOs();

  // 2. The window.
  const open = () => {
    const argument: ShellArgument = {
      os,
      build: shell.build,
      plugins: host?.names ?? [],
    };
    const created = new BrowserWindow({
      title: shell.name,
      width: 1200,
      height: 820,
      minWidth: 360,
      minHeight: 480,
      show: false,
      webPreferences: {
        preload,
        contextIsolation: true,
        sandbox: true,
        nodeIntegration: false,
        additionalArguments: [`${ARGUMENT}${JSON.stringify(argument)}`],
      },
    });
    window = created;
    created.once('ready-to-show', () => created.show());
    created.on('closed', () => {
      if (window === created) window = undefined;
    });

    // 4. The guard.
    const contents = created.webContents;
    contents.on('will-navigate', (event, target) => {
      if (sameSite(target)) return;
      event.preventDefault();
      if (isWeb(target)) void system.openExternal(target);
    });
    contents.setWindowOpenHandler(({ url: target }) => {
      // A file the page made, or another page of the site: a plain window.
      if (target.startsWith(`blob:${origin}/`) || sameSite(target))
        return {
          action: 'allow',
          overrideBrowserWindowOptions: {
            webPreferences: { contextIsolation: true, sandbox: true },
          },
        };
      if (isWeb(target)) void system.openExternal(target);
      return { action: 'deny' };
    });

    // 5. Offline.
    contents.on(
      'did-fail-load',
      (_event, code, _description, failed, isMainFrame) => {
        if (isMainFrame && sameSite(failed) && UNREACHABLE.has(code))
          void contents.loadURL(offlinePage(shell.name, url));
      },
    );

    void created.loadURL(url);
    return created;
  };

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit();
  });
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) open();
  });

  void app.whenReady().then(() => {
    session.defaultSession.setPermissionRequestHandler(
      (_contents, _permission, callback, details) =>
        callback(sameSite(details.requestingUrl)),
    );
    session.defaultSession.setPermissionCheckHandler(
      (_contents, _permission, requestingOrigin) => requestingOrigin === origin,
    );
    host = pluginHost({
      shell,
      os,
      origin,
      dataRoot: join(app.getPath('userData'), 'capabilities'),
      plugins,
      emit: (plugin, event, data) => {
        for (const page of pages()) page.send(EVENT, plugin, event, data);
      },
      onOpenUrl: links.listen,
      focus,
    });
    const answering = host;
    ipcMain.handle(CALL, (event, plugin, method, options) =>
      answering.call(event, plugin, method, options),
    );
    open();
  });
};
