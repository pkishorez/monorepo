import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import {
  app,
  BrowserWindow,
  ipcMain,
  net,
  protocol,
  session,
  shell as system,
} from 'electron';
import type { WebContents } from 'electron';
import type { DesktopAppConfig } from '../../config/index.ts';
import type { DesktopPlugin } from '../../plugin/index.ts';
import { ARGUMENT, CALL, EVENT } from '../contract/index.ts';
import type { ShellArgument } from '../contract/index.ts';
import { appLinks } from './links.ts';
import { desktopOs, isPermissionAllowed, pluginHost } from './plugins.ts';
import { fileFor, SCHEME, type Site, siteOf } from './site.ts';

export interface StartOptions {
  readonly shell: DesktopAppConfig;
  readonly url: string;
  readonly web: string;
  readonly plugins: ReadonlyArray<DesktopPlugin>;
  readonly carried: Readonly<Record<string, string>>;
  readonly preload: string;
}

const isWeb = (url: string) => /^https?:/i.test(url);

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

const serveWebsite = (site: Site, folder: () => string) =>
  protocol.handle(SCHEME, (request) => {
    const file = site.holds(request.url)
      ? fileFor(folder(), decodeURIComponent(new URL(request.url).pathname))
      : undefined;
    return file === undefined
      ? new Response(null, { status: 404 })
      : net.fetch(pathToFileURL(file).href);
  });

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
  web,
  plugins,
  carried,
  preload,
}: StartOptions) => {
  const site = siteOf(shell.id);
  let serving = web;
  protocol.registerSchemesAsPrivileged([
    {
      scheme: SCHEME,
      privileges: {
        standard: true,
        secure: true,
        supportFetchAPI: true,
        corsEnabled: true,
      },
    },
  ]);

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
    void created.loadURL(site.url);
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
    serveWebsite(site, () => serving);
    host = pluginHost({
      shell,
      carried,
      website: {
        url,
        builtIn: web,
        serve: (folder) => {
          serving = folder;
          for (const page of pagesOnSite()) page.reload();
        },
      },
      os,
      holds: site.holds,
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
