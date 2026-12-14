import {
  UI_LOADED_ATTRIBUTE,
  UI_SERVED_ATTRIBUTE,
  UI_UPDATE_ATTRIBUTE,
} from '@kestack/connect-protocol/forward';
import { FRAME_CONNECT, FRAME_FAILED } from '@kestack/connect-protocol/frame';
import { themeScript } from '@kestack/web-platform/theme/script';
import { CODE } from './code.js';

export const WORKER_PATH = '/ui/sw.js';

export const MANIFEST_PATH = '/connect/manifest.webmanifest';

export const ICON_PATH = '/connect/icon.svg';

export const APPLE_ICON_PATH = '/connect/apple-touch-icon.png';

export const PNG_ICONS = {
  '/connect/icon-192.png': { size: 192, shape: 'tile' },
  '/connect/icon-512.png': { size: 512, shape: 'tile' },
  '/connect/icon-maskable-512.png': { size: 512, shape: 'bleed' },
  [APPLE_ICON_PATH]: { size: 180, shape: 'bleed' },
} as const;

export const THEME_COLOR = '#0a0a0a';

const CACHE = 'connect-plugin-page';

const CACHE_BEFORE = 'connect-plugin-ui';

const CODE_CACHE_BEFORE = 'connect-plugin-code';

const CONNECT_PREFIX = '/connect/';

export const ASSETS_PREFIX = '/ui/assets/';

const escaped = (text: string) =>
  text.replace(/[<>&"']/g, (char) => `&#${char.charCodeAt(0)};`);

export const titled = (name: string) =>
  name
    .split('-')
    .filter((word) => word !== '')
    .map((word) => `${word[0]!.toUpperCase()}${word.slice(1)}`)
    .join(' ');

const originOf = (hub: string) =>
  JSON.stringify(`https://${hub}`).replace(/</g, '\\u003c');

const OPENING_AFTER = 300;

const MESSAGE_STYLES = `#message{position:fixed;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;padding:24px;text-align:center;text-wrap:balance;background:Canvas;color:CanvasText;font:16px/24px system-ui,sans-serif;-webkit-font-smoothing:antialiased}#message[hidden],#message [hidden],#message p:empty{display:none}#message h1{margin:0;font-size:17px;font-weight:600}#message p{margin:0;max-width:20rem;opacity:.65}#message button{margin-top:12px;min-height:44px;padding:0 20px;border:0;border-radius:10px;background:CanvasText;color:Canvas;font:500 16px/24px system-ui,sans-serif;touch-action:manipulation;cursor:pointer}#message button:active{opacity:.8}`;

const THEME = themeScript({ defaultTheme: 'dark' });

const RELOADED_KEY = 'connect-plugin:reloaded-for';

export const UNNAMED = 'unnamed';

export const VERSION_WATCH = `const watchVersion = (page) => {
  let loaded;
  let warned = null;
  const step = async () => {
    if (loaded === undefined) loaded = await page.loaded().catch(() => null);
    if (!page.online()) return 'offline';
    const served = await page.served().catch(() => null);
    if (served === null) return 'unknown';
    if (loaded === null) loaded = served;
    if (served === loaded) return 'current';
    let tried;
    try {
      tried = page.store.getItem('${RELOADED_KEY}');
    } catch {
      return 'stuck';
    }
    if (tried === served) {
      if (warned !== served) page.warn('Connect: this page reloaded once for ' + served + ' and still runs ' + loaded + '; it keeps running.');
      warned = served;
      return 'stuck';
    }
    if (!(await page.fetchUi(served).catch(() => false))) return 'unknown';
    try {
      page.store.setItem('${RELOADED_KEY}', served);
      if (page.store.getItem('${RELOADED_KEY}') !== served) return 'stuck';
    } catch {
      return 'stuck';
    }
    page.reload();
    return 'reloaded';
  };
  return async () => {
    const state = await step();
    page.report?.(state, loaded ?? null);
    return state;
  };
};`;

export const SERVED_NOW = `const servedNow = (told, ask) => async () => {
  const version = told();
  return version === null ? ask() : version || null;
};`;

const WATCH = `${VERSION_WATCH}
${SERVED_NOW}
const told = () => document.documentElement.getAttribute('${UI_SERVED_ATTRIBUTE}');
const check = watchVersion({
  loaded: async () => running.version ?? '${UNNAMED}',
  online: () => navigator.onLine,
  served: servedNow(told, served),
  fetchUi: async (version) => (await code.of(version)).version === version,
  store: (() => {
    try {
      return sessionStorage;
    } catch {
      return null;
    }
  })(),
  reload: () => location.reload(),
  warn: (why) => console.warn(why),
  report: (state, loaded) => {
    const root = document.documentElement;
    root.setAttribute('${UI_UPDATE_ATTRIBUTE}', state);
    if (loaded !== null) root.setAttribute('${UI_LOADED_ATTRIBUTE}', loaded);
  },
});
let checking = false;
const checkNow = () => {
  if (checking) return;
  checking = true;
  check().catch(() => {}).finally(() => (checking = false));
};
checkNow();
new MutationObserver(checkNow).observe(document.documentElement, {
  attributes: true,
  attributeFilter: ['${UI_SERVED_ATTRIBUTE}'],
});
setInterval(checkNow, 60000);
addEventListener('online', checkNow);
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') checkNow();
});`;

export const ALONE = `const aloneOver = (page) => {
  let opened = false;
  page.after(${OPENING_AFTER}, () => {
    if (!opened) page.show({ title: 'Opening ' + page.title + '…', text: '', again: false });
  });
  return {
    ready: () => {
      if (opened) return;
      opened = true;
      page.hide();
    },
    failed: (why) => {
      opened = true;
      page.show({ title: page.title + ' didn’t open', text: why, again: true });
    },
  };
};`;

const boot = (hub: string) => `${CODE}
${ALONE}
const framed = window.parent !== window;
const HUB = ${originOf(hub)};
if ('serviceWorker' in navigator) navigator.serviceWorker.register('${WORKER_PATH}', { scope: '/' }).catch(() => {});
const root = document.getElementById('root');
const message = document.getElementById('message');
message.querySelector('button').addEventListener('click', () => location.reload());
document.documentElement.toggleAttribute('data-framed', framed);
const channel = framed ? new MessageChannel() : null;
if (channel !== null) parent.postMessage({ _tag: '${FRAME_CONNECT}' }, HUB, [channel.port2]);
const alone = framed
  ? null
  : aloneOver({
      title: document.title,
      after: (ms, then) => setTimeout(then, ms),
      show: ({ title, text, again }) => {
        message.querySelector('h1').textContent = title;
        message.querySelector('p').textContent = text;
        message.querySelector('button').hidden = !again;
        message.hidden = false;
        if (again) addEventListener('online', () => location.reload(), { once: true });
      },
      hide: () => message.remove(),
    });
const run = async () => {
  const running = await code.any();
  const styles = document.createElement('style');
  styles.textContent = await running.styles.text();
  document.head.append(styles);
  (await pluginIn(running)).mount(root, {
    port: channel?.port1,
    onReady: () => alone?.ready(),
  });
  return running;
};
const running = await run().catch((error) => {
  const why = String(error?.message ?? error);
  if (framed) parent.postMessage({ _tag: '${FRAME_FAILED}', why }, HUB);
  else alone?.failed(why);
  throw error;
});
${WATCH}`;

export const shellHtml = (plugin: string, hub: string) => {
  const title = escaped(titled(plugin));
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="color-scheme" content="light dark">
<meta name="theme-color" content="${THEME_COLOR}">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="${title}">
<script>${THEME}</script>
<title>${title}</title>
<link rel="manifest" href="${MANIFEST_PATH}" crossorigin="use-credentials">
<link rel="apple-touch-icon" href="${APPLE_ICON_PATH}">
<link rel="icon" href="/ui/assets/icon.svg" type="image/svg+xml">
<style>html,body,#root{height:100%;margin:0}html[data-framed]{--safe-top:0px;--safe-right:0px;--safe-bottom:0px;--safe-left:0px}${MESSAGE_STYLES}</style>
<script type="module">${boot(hub)}</script>
</head>
<body><div id="root"></div><main id="message" role="status" hidden><h1></h1><p></p><button type="button" hidden>Try again</button></main></body>
</html>
`;
};

export const manifestOf = (title: string) => ({
  id: '/',
  name: title,
  short_name: title,
  start_url: '/',
  scope: '/',
  display: 'standalone',
  theme_color: THEME_COLOR,
  background_color: THEME_COLOR,
  icons: [
    { src: ICON_PATH, sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
    ...Object.entries(PNG_ICONS).map(([src, { size, shape }]) => ({
      src,
      sizes: `${size}x${size}`,
      type: 'image/png',
      purpose: shape === 'tile' ? 'any' : 'maskable',
    })),
  ],
});

export const workerScript = `const CACHE = '${CACHE}';
const ASSETS = '${ASSETS_PREFIX}';
const isShell = (response) =>
  (response.headers.get('content-type') ?? '').startsWith('text/html');
const warm = async () => {
  try {
    const response = await fetch('/', { cache: 'no-cache' });
    if (response.ok && !response.redirected && isShell(response))
      await (await caches.open(CACHE)).put('/', response);
  } catch {}
};
self.addEventListener('install', (event) => {
  event.waitUntil(Promise.all([warm(), self.skipWaiting()]));
});
self.addEventListener('activate', (event) => {
  event.waitUntil(Promise.all([self.clients.claim(), caches.delete('${CACHE_BEFORE}'), caches.delete('${CODE_CACHE_BEFORE}')]));
});
const keptOver = (response, navigate) =>
  response.status >= 500 || (!navigate && response.status === 401);
const fresh = async (request, key, navigate, keep) => {
  const cache = await caches.open(CACHE);
  let response;
  try {
    response = await fetch(request);
  } catch (error) {
    const kept = await cache.match(key);
    if (kept) return kept;
    throw error;
  }
  if (response.ok) {
    if (keep(response)) await cache.put(key, response.clone());
    return response;
  }
  if (keptOver(response, navigate)) {
    const kept = await cache.match(key);
    if (kept) return kept;
  }
  return response;
};
self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('${CONNECT_PREFIX}')) return;
  if (request.mode === 'navigate') {
    const root = url.pathname === '/';
    event.respondWith(fresh(request, '/', true, (response) => root && isShell(response)));
    return;
  }
  if (url.pathname.startsWith(ASSETS))
    event.respondWith(fresh(request, url.pathname, false, () => true));
});
`;
