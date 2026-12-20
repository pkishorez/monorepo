import { join, resolve } from 'node:path';
import {
  app,
  BrowserWindow,
  ipcMain,
  session,
  shell as system,
} from 'electron';
import type { WebContents } from 'electron';
import type { DesktopAppConfig } from '../../config/index.ts';
import type { DesktopPlugin } from '../../plugin/index.ts';
import { ARGUMENT, CALL, EVENT } from '../contract/index.ts';
import type { ShellArgument } from '../contract/index.ts';
import { appLinks } from './links.ts';
import { offlinePage } from './offline.ts';
import { desktopOs, isPermissionAllowed, pluginHost } from './plugins.ts';

export interface StartOptions {
  readonly shell: DesktopAppConfig;
  readonly url: string;
  readonly plugins: ReadonlyArray<DesktopPlugin>;
  readonly carried: Readonly<Record<string, string>>;
  readonly preload: string;
}

const netErrors = {
  NETWORK_CHANGED: -21,
  CONNECTION_CLOSED: -100,
  CONNECTION_RESET: -101,
  CONNECTION_REFUSED: -102,
  CONNECTION_FAILED: -104,
  NAME_NOT_RESOLVED: -105,
  INTERNET_DISCONNECTED: -106,
  ADDRESS_UNREACHABLE: -109,
  CONNECTION_TIMED_OUT: -118,
  NAME_RESOLUTION_FAILED: -137,
};

const siteUnreachable = new Set(Object.values(netErrors));

const isWeb = (url: string) => /^https?:/i.test(url);

interface Site {
  readonly url: string;
  readonly origin: string;
  readonly holds: (target: string) => boolean;
}

const siteAt = (url: string): Site => {
  const origin = new URL(url).origin;
  return {
    url,
    origin,
    holds: (target) => {
      try {
        return new URL(target).origin === origin;
      } catch {
        return false;
      }
    },
  };
};

const keepDataUnderId = (shell: DesktopAppConfig) => {
  app.setName(shell.name);
  app.setPath('userData', join(app.getPath('appData'), shell.id));
};

const openLinksOnScheme = (scheme: string) => {
  if (app.isPackaged || process.platform === 'darwin')
    app.setAsDefaultProtocolClient(scheme);
  else
    app.setAsDefaultProtocolClient(scheme, process.execPath, [
      resolve(process.argv[1] ?? '.'),
    ]);
};

const keepWindowOnSite = (contents: WebContents, site: Site) => {
  const openInSystemBrowser = (target: string) => {
    if (isWeb(target)) void system.openExternal(target);
  };
  contents.on('will-navigate', (event, target) => {
    if (site.holds(target)) return;
    event.preventDefault();
    openInSystemBrowser(target);
  });
  contents.setWindowOpenHandler(({ url: target }) => {
    const madeByPage = target.startsWith(`blob:${site.origin}/`);
    if (madeByPage || site.holds(target))
      return {
        action: 'allow',
        overrideBrowserWindowOptions: {
          webPreferences: { contextIsolation: true, sandbox: true },
        },
      };
    openInSystemBrowser(target);
    return { action: 'deny' };
  });
};

const showOfflinePageWhenUnreachable = (
  contents: WebContents,
  site: Site,
  name: string,
) => {
  contents.on(
    'did-fail-load',
    (_event, code, _description, failed, isMainFrame) => {
      if (isMainFrame && site.holds(failed) && siteUnreachable.has(code))
        void contents.loadURL(offlinePage(name, site.url));
    },
  );
};

const grantPermissionsOnlyTo = (
  site: Site,
  allowed: ReadonlyArray<string> | undefined,
) => {
  session.defaultSession.setPermissionRequestHandler(
    (_contents, permission, callback, details) =>
      callback(
        site.holds(details.requestingUrl) &&
          isPermissionAllowed(permission, allowed),
      ),
  );
  session.defaultSession.setPermissionCheckHandler(
    (_contents, permission, requestingOrigin) =>
      site.holds(requestingOrigin) && isPermissionAllowed(permission, allowed),
  );
};

export const start = ({
  shell,
  url,
  plugins,
  carried,
  preload,
}: StartOptions) => {
  const site = siteAt(url);

  keepDataUnderId(shell);
  if (!app.requestSingleInstanceLock()) {
    app.quit();
    return;
  }
  const links = appLinks(shell.id);
  openLinksOnScheme(shell.id);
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

  const pagesOnSite = () =>
    BrowserWindow.getAllWindows()
      .map((each) => each.webContents)
      .filter((contents) => site.holds(contents.getURL()));
  let host: ReturnType<typeof pluginHost> | undefined;
  const os = desktopOs();

  const open = () => {
    const argument: ShellArgument = {
      os,
      build: shell.desktop.build,
      plugins: host?.names ?? [],
    };
    const created = new BrowserWindow({
      title: shell.name,
      width: shell.desktop.width ?? 1200,
      height: shell.desktop.height ?? 820,
      minWidth: shell.desktop.minWidth ?? 360,
      minHeight: shell.desktop.minHeight ?? 480,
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
    keepWindowOnSite(created.webContents, site);
    showOfflinePageWhenUnreachable(created.webContents, site, shell.name);
    void created.loadURL(url);
    return created;
  };

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit();
  });
  app.on('activate', () => {
    if (window === undefined || window.isDestroyed()) open();
  });

  let quitting = false;
  app.on('before-quit', (event) => {
    if (quitting || host === undefined) return;
    quitting = true;
    event.preventDefault();
    void host.dispose().finally(() => app.quit());
  });

  void app.whenReady().then(() => {
    grantPermissionsOnlyTo(site, shell.desktop.permissions);
    host = pluginHost({
      shell,
      carried,
      os,
      origin: site.origin,
      dataRoot: join(app.getPath('userData'), 'plugins'),
      plugins,
      emit: (plugin, event, data) => {
        for (const page of pagesOnSite()) page.send(EVENT, plugin, event, data);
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
