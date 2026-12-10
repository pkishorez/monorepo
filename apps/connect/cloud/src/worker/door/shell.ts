export const WORKER_PATH = '/ui/sw.js';

const CACHE = 'connect-plugin-ui';

const escaped = (text: string) =>
  text.replace(/[<>&"']/g, (char) => `&#${char.charCodeAt(0)};`);

export const titled = (name: string) =>
  name
    .split('-')
    .filter((word) => word !== '')
    .map((word) => `${word[0]!.toUpperCase()}${word.slice(1)}`)
    .join(' ');

const BOOT = `const dark = matchMedia('(prefers-color-scheme: dark)');
const paint = () => document.documentElement.classList.toggle('dark', dark.matches);
paint();
dark.addEventListener('change', paint);
if (window.top !== window) document.documentElement.setAttribute('data-framed', '');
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

export const workerScript = `const CACHE = '${CACHE}';
const KEPT = ['/', '/ui/ui.mjs', '/ui/ui.css'];
self.addEventListener('install', (event) => {
  event.waitUntil(self.skipWaiting());
});
self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});
const fresh = async (request, key) => {
  const cache = await caches.open(CACHE);
  try {
    const response = await fetch(request);
    if (response.ok) await cache.put(key, response.clone());
    return response;
  } catch (error) {
    const kept = await cache.match(key);
    if (kept) return kept;
    throw error;
  }
};
self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (request.mode === 'navigate') {
    event.respondWith(fresh(request, '/'));
    return;
  }
  if (KEPT.includes(url.pathname) || url.pathname.startsWith('/ui/assets/'))
    event.respondWith(fresh(request, url.pathname));
});
`;
