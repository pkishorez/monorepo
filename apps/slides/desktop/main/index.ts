import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  app,
  BrowserWindow,
  clipboard,
  desktopCapturer,
  ipcMain,
  Menu,
  screen,
  session,
  shell,
  systemPreferences,
} from 'electron';
import {
  CHANNEL,
  DECKS_SWITCH,
  type BridgeFocus,
  type BridgePermission,
  type BridgeSource,
  type StageMenu,
  type StagePick,
} from '../bridge.ts';
import { startDeckServer, type DeckServer } from './deck-server/index.ts';
import { serveUi } from './ui-server.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const appDir = join(here, '..');
const preload = join(here, 'preload.cjs');
const CANVAS = '#1b1c20';

app.setName('ke slides');
app.setPath('userData', join(app.getPath('appData'), 'Slides'));

// Opened from the Dock or Finder, the app doesn't see the shell's environment. Ask the
// login shell once for XDG_DATA_HOME, so the Decks folder is the same however it starts.
if (
  app.isPackaged &&
  !process.env['XDG_DATA_HOME'] &&
  !process.env['SLIDES_DECKS_DIR']
) {
  try {
    const found = execFileSync(
      process.env['SHELL'] || '/bin/zsh',
      ['-ilc', 'printf "%s" "$XDG_DATA_HOME"'],
      {
        encoding: 'utf8',
        timeout: 3000,
        stdio: ['ignore', 'pipe', 'ignore'],
      },
    )
      .trim()
      .split('\n')
      .pop();
    if (found?.startsWith('/')) process.env['XDG_DATA_HOME'] = found;
  } catch {
    // No answer: the default folder, ~/.local/share/kestack/slides, is used.
  }
}
if (!app.requestSingleInstanceLock()) app.quit();

let origin = '';
let decks: DeckServer | undefined;
const windows: {
  library?: BrowserWindow | undefined;
  control?: BrowserWindow | undefined;
  stage?: BrowserWindow | undefined;
} = {};
const firstSize = { width: 1280, height: 720 };
// Chosen in the Control, and kept for the next Stage.
let stageOnTop = false;
let stageHidden = false;
let stageMenu: StageMenu = {
  onTop: false,
  follow: true,
  showing: null,
  choices: [],
};

// The Stage's right-click menu is the one way to steer it from itself.
// Each pick goes to the Control, which owns the Show's choices.
const pickFromStage = (pick: StagePick) =>
  windows.control?.webContents.send(CHANNEL.stagePick, pick);

const showStageMenu = (stage: BrowserWindow) =>
  Menu.buildFromTemplate([
    ...(stageMenu.choices.length > 0
      ? [
          { label: 'Show', enabled: false },
          ...stageMenu.choices.map((choice) => ({
            label: choice.label,
            type: 'radio' as const,
            checked: stageMenu.showing === choice.id,
            click: () => pickFromStage({ show: choice.id }),
          })),
          { type: 'separator' as const },
        ]
      : []),
    {
      label: 'Always on top',
      type: 'checkbox',
      checked: stageMenu.onTop,
      click: () => pickFromStage('onTop'),
    },
    {
      label: 'Follow focus',
      type: 'checkbox',
      checked: stageMenu.follow,
      click: () => pickFromStage('follow'),
    },
    { type: 'separator' },
    {
      label: 'Hide Stage (the call freezes)',
      click: () => pickFromStage('hide'),
    },
    { label: 'End Show', click: () => pickFromStage('end') },
  ]).popup({ window: stage });

const make = (
  options: Electron.BrowserWindowConstructorOptions,
  { quiet = false } = {},
) => {
  const created = new BrowserWindow({
    show: false,
    backgroundColor: CANVAS,
    ...options,
    webPreferences: {
      preload,
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      additionalArguments: [
        `${DECKS_SWITCH}${encodeURIComponent(JSON.stringify({ origin: decks?.origin, root: decks?.root }))}`,
      ],
    },
  });
  created.once('ready-to-show', () =>
    quiet ? created.showInactive() : created.show(),
  );
  // The page's <title> would rename the window; window managers match the Stage by its own title.
  created.on('page-title-updated', (event) => event.preventDefault());
  created.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:/.test(url)) void shell.openExternal(url);
    return { action: 'deny' };
  });
  created.webContents.on('will-navigate', (event, url) => {
    if (!url.startsWith(origin)) event.preventDefault();
  });
  return created;
};

const openLibrary = () => {
  if (windows.library && !windows.library.isDestroyed())
    return windows.library.focus();
  const library = make({
    title: 'ke slides',
    width: 1180,
    height: 800,
    minWidth: 720,
    minHeight: 520,
    titleBarStyle: 'hiddenInset',
  });
  windows.library = library;
  library.on('closed', () => (windows.library = undefined));
  void library.loadURL(`${origin}/`);
};

const query = (deck: string | null) =>
  deck === null ? '' : `?deck=${encodeURIComponent(deck)}`;

const sendAll = (channel: string, data: unknown) => {
  for (const each of BrowserWindow.getAllWindows())
    if (!each.isDestroyed()) each.webContents.send(channel, data);
};

const openControl = (deck: string | null) => {
  const url = `${origin}/control${query(deck)}`;
  const existing = windows.control;
  if (existing && !existing.isDestroyed()) {
    windows.stage?.close();
    void existing.loadURL(url);
    existing.focus();
    return;
  }
  const control = make({
    title: 'ke slides — Control',
    width: 1320,
    height: 860,
    minWidth: 980,
    minHeight: 600,
    titleBarStyle: 'hiddenInset',
  });
  windows.control = control;
  control.on('closed', () => {
    windows.control = undefined;
    windows.stage?.close();
  });
  void control.loadURL(url);
};

const openStage = (deck: string | null) => {
  windows.stage?.close();
  const area = screen.getPrimaryDisplay().workArea;
  const stage = make(
    {
      title: 'ke slides — Stage',
      width: firstSize.width,
      height: firstSize.height,
      x: Math.round(area.x + (area.width - firstSize.width) / 2),
      y: Math.round(area.y + (area.height - firstSize.height) / 2),
      resizable: false,
      acceptFirstMouse: true,
      enableLargerThanScreen: true,
      frame: false,
      backgroundColor: '#000000',
      roundedCorners: true,
    },
    // The Stage only shows; it opens behind nothing and takes no focus, so the Control keeps the keys.
    { quiet: true },
  );
  windows.stage = stage;
  pin(stage);
  stage.webContents.on('context-menu', () => showStageMenu(stage));
  stage.on('closed', () => {
    windows.stage = undefined;
    stageHidden = false;
    sendAll(CHANNEL.stageOpen, false);
    watchFocus();
  });
  void stage.loadURL(`${origin}/stage${query(deck)}`);
  stage.once('ready-to-show', () => {
    if (stageHidden) stage.hide();
    sendAll(CHANNEL.stageOpen, true);
  });
  watchFocus();
};

// Above every window, on every Space and over full-screen apps, while pinned.
const pin = (stage: BrowserWindow) => {
  stage.setAlwaysOnTop(stageOnTop, 'floating');
  stage.setVisibleOnAllWorkspaces(stageOnTop, {
    visibleOnFullScreen: true,
    skipTransformProcessType: true,
  });
};

// Only the size changes, and the top-left corner stays where it is, even when that
// takes the Stage past the edge of the screen. A window manager such as OmniWM parks a
// window on another workspace by moving it off screen; moving the Stage would undo that.
const fitStage = (size: { width: number; height: number }) => {
  const stage = windows.stage;
  if (!stage || stage.isDestroyed()) return;
  const width = Math.max(160, Math.round(size.width));
  const height = Math.max(90, Math.round(size.height));
  const bounds = stage.getBounds();
  if (width === bounds.width && height === bounds.height) return;
  stage.setBounds({ x: bounds.x, y: bounds.y, width, height }, false);
};

const permission = (): BridgePermission => {
  const status = systemPreferences.getMediaAccessStatus('screen');
  return status === 'granted'
    ? 'granted'
    : status === 'denied' || status === 'restricted'
      ? 'denied'
      : 'unknown';
};

const ownIds = () =>
  new Set(
    BrowserWindow.getAllWindows()
      .filter((each) => !each.isDestroyed())
      .map((each) => each.getMediaSourceId()),
  );

const windowNumber = (id: string) => Number(id.split(':')[1]);

// get-windows sometimes comes back empty; keep the last app name each window had.
const knownApps = new Map<number, string>();

const listSources = async (): Promise<ReadonlyArray<BridgeSource>> => {
  const [captured, open] = await Promise.all([
    desktopCapturer.getSources({
      types: ['window', 'screen'],
      thumbnailSize: { width: 480, height: 300 },
      fetchWindowIcons: true,
    }),
    import('get-windows')
      .then(({ openWindows }) =>
        openWindows({
          accessibilityPermission: false,
          screenRecordingPermission: true,
        }),
      )
      .catch(() => []),
  ]);
  for (const each of open) knownApps.set(each.id, each.owner.name);
  const mine = ownIds();
  return captured
    .filter((source) => !mine.has(source.id) && !source.thumbnail.isEmpty())
    .map((source) => {
      const isScreen = source.id.startsWith('screen:');
      const app = knownApps.get(windowNumber(source.id));
      return {
        id: source.id,
        kind: isScreen ? ('screen' as const) : ('window' as const),
        app: isScreen ? 'Displays' : (app ?? source.name),
        title: source.name,
        thumbnail: source.thumbnail.toDataURL(),
        icon:
          source.appIcon && !source.appIcon.isEmpty()
            ? source.appIcon.resize({ width: 32 }).toDataURL()
            : null,
      };
    })
    .filter(
      (source) => source.app !== app.getName() && source.app !== 'Electron',
    );
};

let lastFocus = '';
let focusTimer: ReturnType<typeof setInterval> | undefined;
let checking = false;

const ourFocus = (): BridgeFocus | null => {
  const focused = BrowserWindow.getFocusedWindow();
  if (!focused) return null;
  if (focused === windows.stage) return { _tag: 'Stage' };
  if (focused === windows.control) return { _tag: 'Control' };
  return { _tag: 'Library' };
};

const checkFocus = async () => {
  if (checking) return;
  checking = true;
  try {
    let focus = ourFocus();
    if (focus === null) {
      const { activeWindow } = await import('get-windows');
      const active = await activeWindow({
        accessibilityPermission: false,
        screenRecordingPermission: true,
      }).catch(() => undefined);
      focus = active
        ? {
            _tag: 'Window',
            id: `window:${active.id}:0`,
            app: active.owner.name,
            title: active.title,
          }
        : { _tag: 'Elsewhere' };
    }
    const key = JSON.stringify(focus);
    if (key !== lastFocus) {
      lastFocus = key;
      sendAll(CHANNEL.focus, focus);
    }
  } finally {
    checking = false;
  }
};

function watchFocus() {
  const wanted = windows.stage !== undefined;
  if (wanted && focusTimer === undefined)
    focusTimer = setInterval(() => void checkFocus(), 200);
  if (!wanted && focusTimer !== undefined) {
    clearInterval(focusTimer);
    focusTimer = undefined;
    lastFocus = '';
  }
}

const answer = () => {
  ipcMain.handle(CHANNEL.sources, () => listSources());
  ipcMain.handle(CHANNEL.permission, () => permission());
  ipcMain.handle(CHANNEL.openSettings, () =>
    shell.openExternal(
      'x-apple.systempreferences:com.apple.preference.security?Privacy_ScreenCapture',
    ),
  );
  ipcMain.handle(CHANNEL.openControl, (_, deck: string | null) =>
    openControl(deck),
  );
  ipcMain.handle(CHANNEL.openStage, (_, deck: string | null) =>
    openStage(deck),
  );
  ipcMain.handle(CHANNEL.closeStage, () => windows.stage?.close());
  ipcMain.handle(CHANNEL.describeStage, (_, menu: StageMenu) => {
    stageMenu = menu;
  });
  ipcMain.handle(CHANNEL.pinStage, (_, onTop: boolean) => {
    stageOnTop = onTop;
    if (windows.stage) pin(windows.stage);
  });
  ipcMain.handle(CHANNEL.showStage, (_, visible: boolean) => {
    stageHidden = !visible;
    const stage = windows.stage;
    if (!stage) return;
    if (visible) stage.showInactive();
    else stage.hide();
  });
  ipcMain.handle(
    CHANNEL.fitStage,
    (_, size: { width: number; height: number }) => fitStage(size),
  );
  ipcMain.on(CHANNEL.moveStage, (_, point: { x: number; y: number }) => {
    const stage = windows.stage;
    const x = Math.round(point.x) + 0;
    const y = Math.round(point.y) + 0;
    if (!Number.isFinite(x) || !Number.isFinite(y)) return;
    if (stage && !stage.isDestroyed()) stage.setPosition(x, y, false);
  });
  ipcMain.handle(CHANNEL.openLibrary, () => {
    openLibrary();
  });
  ipcMain.handle(CHANNEL.reveal, (_, path: string) =>
    shell.openPath(path).then(() => undefined),
  );
  ipcMain.handle(CHANNEL.copy, (_, text: string) => clipboard.writeText(text));
};

// Where agents' `deck` tool lives: this checkout when run from the repo; when packaged,
// the checkout it was packaged from (`pnpm package` writes it), if it is still there.
const repo = () => {
  if (!app.isPackaged) return appDir;
  try {
    const { dir } = JSON.parse(
      readFileSync(join(here, 'repo.json'), 'utf8'),
    ) as { dir?: string };
    return dir && existsSync(join(dir, 'decks', 'tool')) ? dir : null;
  } catch {
    return null;
  }
};

// Packaged, the pages are built into .desktop/ui; from the repo, Vite serves them and reloads on save.
const startServer = async () => {
  if (app.isPackaged) {
    const served = await serveUi(join(here, 'ui'));
    app.on('will-quit', () => served.close());
    return served.origin;
  }
  process.env['SLIDES_DECK_SERVER'] = 'outside';
  const { createServer } = await import('vite');
  const server = await createServer({
    configFile: join(appDir, 'vite.config.ts'),
    root: appDir,
    clearScreen: false,
    server: { port: 4710, strictPort: false, host: '127.0.0.1' },
  });
  await server.listen();
  const address = server.httpServer?.address();
  const port =
    typeof address === 'object' && address !== null ? address.port : 4710;
  app.on('will-quit', () => void server.close());
  return `http://127.0.0.1:${port}`;
};

app.on('second-instance', () => openLibrary());
app.on('activate', () => {
  if (origin && BrowserWindow.getAllWindows().length === 0) openLibrary();
});
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

void app.whenReady().then(async () => {
  Menu.setApplicationMenu(
    Menu.buildFromTemplate([
      { role: 'appMenu' },
      { role: 'fileMenu' },
      { role: 'editMenu' },
      { role: 'viewMenu' },
      { role: 'windowMenu' },
    ]),
  );
  session.defaultSession.setPermissionRequestHandler(
    (_contents, permissionName, callback, details) => {
      const allowed =
        details.requestingUrl.startsWith(origin) &&
        ['media', 'display-capture', 'clipboard-sanitized-write'].includes(
          permissionName,
        );
      if (!allowed)
        console.warn(
          `[slides] refused ${permissionName} for ${details.requestingUrl}`,
        );
      callback(allowed);
    },
  );
  answer();
  // For poking at the windows from an inspector: electron --inspect .desktop/main.mjs with SLIDES_DEBUG=1.
  if (process.env['SLIDES_DEBUG'])
    Object.assign(globalThis, {
      slides: { windows, fitStage, screen, BrowserWindow },
    });
  decks = await startDeckServer({ tools: repo() });
  app.on('will-quit', () => void decks?.close());
  origin = await startServer();
  openLibrary();
});
