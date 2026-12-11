import {
  SESSION_PATH,
  UI_LOADED_ATTRIBUTE,
  UI_UPDATE_ATTRIBUTE,
  UI_VERSION_HEADER,
} from '@kestack/connect-protocol/forward';
import { themeScript } from '@kestack/web-platform/theme/script';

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

const CACHE = 'connect-plugin-ui';

const CONNECT_PREFIX = '/connect/';

const ASSETS_PREFIX = '/ui/assets/';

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

const WATCH = `${VERSION_WATCH}
const check = watchVersion({
  loaded: async () => {
    const kept = navigator.serviceWorker?.controller
      ? await (await caches.open('${CACHE}')).match('/ui/ui.mjs')
      : await fetch('/ui/ui.mjs', { cache: 'only-if-cached', mode: 'same-origin' }).catch(() => undefined);
    if (!navigator.serviceWorker?.controller && !kept?.ok) return null;
    return kept?.headers.get('${UI_VERSION_HEADER}') ?? '${UNNAMED}';
  },
  online: () => navigator.onLine,
  served: async () => {
    const answer = await fetch('${SESSION_PATH}', { cache: 'no-store' });
    if (!answer.ok) return null;
    const { ui } = await answer.json();
    return typeof ui === 'string' ? ui : null;
  },
  fetchUi: async (version) => {
    const [bundle] = await Promise.all([
      fetch('/ui/ui.mjs', { cache: 'no-cache' }),
      fetch('/ui/ui.css', { cache: 'no-cache' }).catch(() => null),
    ]);
    const fetched = bundle.ok && bundle.headers.get('${UI_VERSION_HEADER}') === version;
    if (fetched) {
      const cache = await caches.open('${CACHE}');
      for (const kept of await cache.keys())
        if (new URL(kept.url).pathname.startsWith('${ASSETS_PREFIX}')) await cache.delete(kept);
    }
    return fetched;
  },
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
setInterval(checkNow, 60000);
addEventListener('online', checkNow);
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') checkNow();
});`;

export const FRAME_LINE = `const lineOf = (page) => {
  const tell = (said) => {
    if (page.framed) page.post(said);
  };
  const drawn = page.watch(() => {
    if (page.root.childElementCount === 0) return;
    drawn.stop();
    tell({ _tag: 'FrameDrawn' });
  });
  tell({ _tag: 'FrameOpening' });
  return {
    failed: (error) => {
      drawn.stop();
      tell({ _tag: 'FrameFailed', why: String(error?.message ?? error) });
    },
  };
};`;

const boot = (hub: string) => `${FRAME_LINE}
const framed = window.parent !== window;
if (framed) document.documentElement.setAttribute('data-framed', '');
const root = document.getElementById('root');
const line = lineOf({
  framed,
  root,
  post: (said) => parent.postMessage(said, ${originOf(hub)}),
  watch: (changed) => {
    const observer = new MutationObserver(changed);
    observer.observe(root, { childList: true });
    return { stop: () => observer.disconnect() };
  },
});
if ('serviceWorker' in navigator) navigator.serviceWorker.register('${WORKER_PATH}', { scope: '/' }).catch(() => {});
try {
  const { default: plugin } = await import('/ui/ui.mjs');
  plugin.mount(root);
} catch (error) {
  line.failed(error);
  throw error;
}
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
<link rel="stylesheet" href="/ui/ui.css">
<style>html,body,#root{height:100%;margin:0}</style>
<script type="module">${boot(hub)}</script>
</head>
<body><div id="root"></div></body>
</html>
`;
};

const TIDY = (hub: string) => `const HUB = ${originOf(hub)};
const tell = (answer) => parent.postMessage(answer, HUB);
const PLANS = ['Accounts', 'Computers'];
const tidy = async (event) => {
  if (event.origin !== HUB || event.source !== parent) return;
  removeEventListener('message', tidy);
  const plan = event.data;
  if (typeof plan !== 'object' || plan === null || !PLANS.includes(plan._tag)) {
    tell({ _tag: 'TidyFailed', why: 'Not a Tidy plan.' });
    return;
  }
  try {
    const { default: plugin } = await import('/ui/ui.mjs');
    await plugin.tidy?.(plan);
    tell({ _tag: 'Tidied' });
  } catch (error) {
    tell({ _tag: 'TidyFailed', why: String(error?.message ?? error) });
  }
};
addEventListener('message', tidy);
tell({ _tag: 'TidyReady' });`;

export const tidyHtml = (hub: string) => `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>Tidy</title>
<script type="module">${TIDY(hub)}</script>
</head>
<body></body>
</html>
`;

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
const KEPT = ['/', '/ui/ui.mjs', '/ui/ui.css'];
const ASSETS = '${ASSETS_PREFIX}';
const isShell = (response) =>
  (response.headers.get('content-type') ?? '').startsWith('text/html');
const warm = async () => {
  const cache = await caches.open(CACHE);
  await Promise.all(
    KEPT.map(async (path) => {
      try {
        const response = await fetch(path, { cache: 'no-cache' });
        if (response.ok && !response.redirected && (path !== '/' || isShell(response)))
          await cache.put(path, response);
      } catch {}
    }),
  );
};
self.addEventListener('install', (event) => {
  event.waitUntil(Promise.all([warm(), self.skipWaiting()]));
});
self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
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
const ASKED_FRESH = ['no-cache', 'reload', 'no-store'];
const keptFirst = async (request, key) => {
  if (!ASKED_FRESH.includes(request.cache)) {
    const kept = await (await caches.open(CACHE)).match(key);
    if (kept) return kept;
  }
  return fresh(request, key, false, () => true);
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
  if (KEPT.includes(url.pathname) || url.pathname.startsWith(ASSETS))
    event.respondWith(keptFirst(request, url.pathname));
});
`;
