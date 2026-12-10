import { themeScript } from '@kestack/web-platform/theme/script';

export const WORKER_PATH = '/ui/sw.js';

const CACHE = 'connect-plugin-ui';

const CONNECT_PREFIX = '/connect/';

const escaped = (text: string) =>
  text.replace(/[<>&"']/g, (char) => `&#${char.charCodeAt(0)};`);

export const titled = (name: string) =>
  name
    .split('-')
    .filter((word) => word !== '')
    .map((word) => `${word[0]!.toUpperCase()}${word.slice(1)}`)
    .join(' ');

const THEME = themeScript({ defaultTheme: 'dark' });

const BOOT = `if (window.top !== window) document.documentElement.setAttribute('data-framed', '');
if ('serviceWorker' in navigator) navigator.serviceWorker.register('${WORKER_PATH}', { scope: '/' }).catch(() => {});
const { default: plugin } = await import('/ui/ui.mjs');
plugin.mount(document.getElementById('root'));`;

export const shellHtml = (plugin: string) => {
  const title = escaped(titled(plugin));
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="color-scheme" content="light dark">
<script>${THEME}</script>
<title>${title}</title>
<link rel="icon" href="/ui/assets/icon.svg" type="image/svg+xml">
<link rel="stylesheet" href="/ui/ui.css">
<style>html,body,#root{height:100%;margin:0}</style>
<script type="module">${BOOT}</script>
</head>
<body><div id="root"></div></body>
</html>
`;
};

const TIDY = (
  hub: string,
) => `const HUB = ${JSON.stringify(`https://${hub}`).replace(/</g, '\\u003c')};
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

export const workerScript = `const CACHE = '${CACHE}';
const KEPT = ['/', '/ui/ui.mjs', '/ui/ui.css'];
self.addEventListener('install', (event) => {
  event.waitUntil(self.skipWaiting());
});
self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});
const keptOver = (response, navigate) =>
  response.status >= 500 || (!navigate && response.status === 401);
const fresh = async (request, key, navigate) => {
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
    await cache.put(key, response.clone());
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
    event.respondWith(fresh(request, '/', true));
    return;
  }
  if (KEPT.includes(url.pathname) || url.pathname.startsWith('/ui/assets/'))
    event.respondWith(fresh(request, url.pathname, false));
});
`;
