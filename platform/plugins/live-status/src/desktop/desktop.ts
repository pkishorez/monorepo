import { BrowserWindow, screen } from 'electron';
import { desktopPlugin } from '@kestack/desktop-platform';
import {
  PLUGIN_NAME,
  type LiveStatusEndOptions,
  type LiveStatusEntry,
  type LiveStatusInput,
  type LiveStatusPlugin,
  type LiveStatusTheme,
  type RawSupport,
} from '../contract/index.ts';
import {
  foldGroups,
  formatBodySummary,
  LIVE_STATUS_THEMES,
  normalizeEntry,
  progressRatio,
} from '../shared/index.ts';

const WIDTH = 308;
const HEIGHT = 44;
const TOP = 10;
const CLICKED_TITLE = 'open';

const escape = (text: string) =>
  text.replace(/[&<>"']/g, (each) => `&#${each.codePointAt(0)!.toString()};`);

const accentOf = (state: LiveStatusEntry['state'], theme: LiveStatusTheme) => {
  switch (state) {
    case 'done':
      return '#34d399';
    case 'failed':
      return '#f87171';
    case 'paused':
      return '#fbbf24';
    case 'active':
      return theme.islandAccent;
  }
};

export const islandPage = (
  entry: LiveStatusEntry,
  theme: LiveStatusTheme = LIVE_STATUS_THEMES.dark,
) => {
  const accent = accentOf(entry.state, theme);
  const ratio =
    entry.body.kind === 'progress'
      ? progressRatio(entry.body.current, entry.body.total)
      : null;
  const barWidth =
    entry.state === 'done' ? 100 : ratio === null ? 0 : Math.round(ratio * 100);
  const timerScript =
    entry.body.kind === 'timer'
      ? `const mode = ${JSON.stringify(entry.body.mode)};
  const at = ${String(entry.body.at)};
  const badge = document.querySelector('.badge');
  const tick = () => {
    const ms = mode === 'countdown' ? at - Date.now() : Date.now() - at;
    const seconds = Math.max(0, Math.ceil(ms / 1000));
    badge.textContent = mode === 'countdown' && seconds === 0
      ? 'Done'
      : Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
    if (mode === 'countdown' && seconds === 0) return;
    setTimeout(tick, 250);
  };
  tick();`
      : '';

  return `<!doctype html>
<meta charset="utf-8">
<style>
  html, body { margin: 0; height: 100%; background: transparent; overflow: hidden; }
  body { font: 500 13px/1 -apple-system, system-ui, sans-serif; -webkit-font-smoothing: antialiased; user-select: none; cursor: default; }
  button { all: unset; position: relative; overflow: hidden; box-sizing: border-box; display: flex; align-items: center; gap: 10px; width: 100%; height: 100%; padding: 0 6px 0 14px; border-radius: 999px; background: #000; color: #fff; box-shadow: inset 0 0 0 1px rgb(255 255 255 / 0.14); animation: in 220ms cubic-bezier(0.23, 1, 0.32, 1); }
  button:active { transform: scale(0.97); transition: transform 150ms ease-out; }
  .dot { flex: none; width: 7px; height: 7px; border-radius: 50%; background: ${accent}; }
  .title { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: rgb(255 255 255 / 0.9); }
  .badge { flex: none; min-width: 44px; padding: 7px 10px; border-radius: 999px; text-align: center; font-weight: 600; font-variant-numeric: tabular-nums; color: ${accent}; background: rgb(255 255 255 / 0.1); }
  .bar { position: absolute; left: 0; bottom: 0; height: 2px; width: ${String(barWidth)}%; background: ${accent}; transition: width 250ms ease-out; }
  @keyframes in { from { opacity: 0; transform: scale(0.92); } }
  @media (prefers-reduced-motion: reduce) { button { animation: none; } }
</style>
<button type="button">
  <span class="dot"></span>
  <span class="title">${escape(entry.title)}</span>
  <span class="badge">${escape(formatBodySummary(entry))}</span>
  ${entry.body.kind === 'progress' ? '<span class="bar"></span>' : ''}
</button>
<script>
  ${timerScript}
  document.querySelector('button').addEventListener('click', () => { document.title = '${CLICKED_TITLE}:' + Date.now(); });
</script>`;
};

export default desktopPlugin<LiveStatusPlugin>(
  PLUGIN_NAME,
  ({ emit, focus, onQuit }) => {
    const entries = new Map<string, LiveStatusEntry>();
    const timers = new Map<string, ReturnType<typeof setTimeout>>();
    let island: BrowserWindow | undefined;
    let theme: LiveStatusTheme = LIVE_STATUS_THEMES.dark;
    let activeDeepLink: string | null = null;

    const sorted = (): LiveStatusEntry[] => [...entries.values()];

    const clearTimer = (id: string) => {
      const timer = timers.get(id);
      if (timer !== undefined) {
        clearTimeout(timer);
        timers.delete(id);
      }
    };

    const closeIsland = () => {
      if (island !== undefined && !island.isDestroyed()) island.close();
      island = undefined;
    };

    const updateDockProgress = (primary: LiveStatusEntry | undefined) => {
      const ratio =
        primary !== undefined &&
        primary.state === 'active' &&
        primary.body.kind === 'progress'
          ? progressRatio(primary.body.current, primary.body.total)
          : null;
      for (const win of BrowserWindow.getAllWindows()) {
        if (win === island || win.isDestroyed()) continue;
        win.setProgressBar(ratio ?? -1);
      }
    };

    const render = async () => {
      const list = sorted();
      emit('change', { entries: list });
      const folded = foldGroups(list);
      const primary = folded[0];
      activeDeepLink = primary?.deepLink ?? null;
      updateDockProgress(primary);
      if (primary === undefined) {
        closeIsland();
        return;
      }
      if (island === undefined || island.isDestroyed()) {
        const { workArea } = screen.getDisplayNearestPoint(
          screen.getCursorScreenPoint(),
        );
        const shown = new BrowserWindow({
          width: WIDTH,
          height: HEIGHT,
          x: Math.round(workArea.x + (workArea.width - WIDTH) / 2),
          y: workArea.y + TOP,
          frame: false,
          transparent: true,
          backgroundColor: '#00000000',
          hasShadow: false,
          resizable: false,
          movable: false,
          minimizable: false,
          maximizable: false,
          fullscreenable: false,
          focusable: false,
          skipTaskbar: true,
          alwaysOnTop: true,
          show: false,
          webPreferences: {
            sandbox: true,
            contextIsolation: true,
            nodeIntegration: false,
          },
        });
        shown.setAlwaysOnTop(true, 'screen-saver');
        shown.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
        shown.once('ready-to-show', () => shown.showInactive());
        shown.on('page-title-updated', (event, title) => {
          event.preventDefault();
          if (title.startsWith(`${CLICKED_TITLE}:`)) {
            focus();
            if (activeDeepLink !== null) {
              emit('open', { deepLink: activeDeepLink });
            }
          }
        });
        shown.on('closed', () => {
          if (island === shown) island = undefined;
        });
        island = shown;
      }
      await island.loadURL(
        `data:text/html;charset=utf-8,${encodeURIComponent(islandPage(primary, theme))}`,
      );
    };

    onQuit(() => {
      for (const timer of timers.values()) clearTimeout(timer);
      timers.clear();
      closeIsland();
    });

    const support: RawSupport = {
      surface: 'desk-island',
      permission: 'granted',
    };

    return {
      support: async () => support,
      requestPermission: async () => support,
      setTheme: async (next: LiveStatusTheme) => {
        theme = next;
        if (entries.size > 0) await render();
      },
      upsert: async (input: LiveStatusInput) => {
        clearTimer(input.id);
        const entry = normalizeEntry(input);
        entries.set(entry.id, entry);
        await render();
        return entry;
      },
      end: async (options: LiveStatusEndOptions) => {
        clearTimer(options.id);
        const current = entries.get(options.id);
        const delay = options.dismissAfterMs ?? 0;
        if (current !== undefined && delay > 0) {
          entries.set(options.id, {
            ...current,
            title: options.title ?? current.title,
            subtitle: options.subtitle ?? current.subtitle,
            state: options.state ?? 'done',
            updatedAt: Date.now(),
          });
          await render();
          timers.set(
            options.id,
            setTimeout(() => {
              timers.delete(options.id);
              entries.delete(options.id);
              void render();
            }, delay),
          );
          return;
        }
        entries.delete(options.id);
        await render();
      },
      list: async () => ({ entries: sorted() }),
    };
  },
);
