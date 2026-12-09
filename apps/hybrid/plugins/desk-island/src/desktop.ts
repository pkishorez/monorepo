import { BrowserWindow, screen } from 'electron';
import { desktopPlugin } from '@kestack/desktop-shell';
import { PLUGIN_NAME, type DeskIslandPlugin, type Timer } from './plugin.ts';

/*
 * The island: a small window of its own, frameless and see-through, at
 * the top middle of the screen the pointer is on, over every app and on
 * every desktop. It never takes focus, so it never pulls the person out
 * of what they are doing. It counts down by itself, so it keeps going
 * while Hybrid is in the background, and with its window closed: the app
 * runs on while the island is up. A click brings Hybrid back. It goes
 * away a few seconds after the timer ends, or when the page ends it.
 */

const WIDTH = 280;
const HEIGHT = 40;
const TOP = 10;
const LINGER_MS = 5_000;
const OPENED = 'open';

const escape = (text: string) =>
  text.replace(/[&<>"']/g, (each) => `&#${each.codePointAt(0)!.toString()};`);

/** The island's page: the title, and the time left, which it counts down itself. A click retitles the page, which the main process hears. */
export const islandPage = ({ title, endsAt }: Timer) => `<!doctype html>
<meta charset="utf-8">
<style>
  html, body { margin: 0; height: 100%; background: transparent; overflow: hidden; }
  body { font: 500 13px/1 -apple-system, system-ui, sans-serif; -webkit-font-smoothing: antialiased; user-select: none; cursor: default; }
  button { all: unset; box-sizing: border-box; display: flex; align-items: center; gap: 10px; width: 100%; height: 100%; padding: 0 5px 0 14px; border-radius: 999px; background: #000; color: #fff; box-shadow: inset 0 0 0 1px rgb(255 255 255 / 0.14); animation: in 240ms cubic-bezier(0.23, 1, 0.32, 1); }
  button:active { transform: scale(0.97); transition: transform 150ms ease-out; }
  .dot { flex: none; width: 7px; height: 7px; border-radius: 50%; background: #ff9f0a; }
  .title { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: rgb(255 255 255 / 0.86); }
  .left { flex: none; min-width: 44px; padding: 7px 10px; border-radius: 999px; text-align: center; font-weight: 600; font-variant-numeric: tabular-nums; color: #ff9f0a; background: rgb(255 159 10 / 0.16); }
  .done .dot { background: #30d158; }
  .done .left { color: #30d158; background: rgb(48 209 88 / 0.16); }
  @keyframes in { from { opacity: 0; transform: scale(0.9); } }
  @media (prefers-reduced-motion: reduce) { button { animation: none; } }
</style>
<button type="button"><span class="dot"></span><span class="title">${escape(title)}</span><span class="left"></span></button>
<script>
  const endsAt = ${String(endsAt)};
  const left = document.querySelector('.left');
  const tick = () => {
    const seconds = Math.max(0, Math.ceil((endsAt - Date.now()) / 1000));
    left.textContent = seconds > 0 ? Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0') : 'Done';
    if (seconds === 0) return void document.body.classList.add('done');
    setTimeout(tick, 250);
  };
  tick();
  document.querySelector('button').addEventListener('click', () => { document.title = '${OPENED}:' + Date.now(); });
</script>`;

export default desktopPlugin<DeskIslandPlugin>(PLUGIN_NAME, ({ focus }) => {
  let island: BrowserWindow | undefined;
  let goes: ReturnType<typeof setTimeout> | undefined;

  const end = () => {
    clearTimeout(goes);
    if (island !== undefined && !island.isDestroyed()) island.close();
    island = undefined;
  };

  const start = (timer: Timer) => {
    end();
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
      if (title.startsWith(`${OPENED}:`)) focus();
    });
    shown.on('closed', () => {
      if (island === shown) island = undefined;
    });
    island = shown;
    goes = setTimeout(end, Math.max(0, timer.endsAt - Date.now()) + LINGER_MS);
    return shown.loadURL(
      `data:text/html;charset=utf-8,${encodeURIComponent(islandPage(timer))}`,
    );
  };

  return {
    start: (timer: Timer) => start(timer),
    end: () => Promise.resolve(end()),
  };
});
