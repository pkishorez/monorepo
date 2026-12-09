import type { PageBuild } from './build.ts';
import { ICON_PATH, MANIFEST_PATH } from './shell.tsx';

export const WORKER_PATH = '/sw.js';

const SHELL_CACHE = 'connect-page-shell';

export const workerScript = (build: PageBuild) => {
  const files = [build.script, ...build.styles, ...build.preloads];
  const version = build.script;
  return `const CACHE = ${JSON.stringify(`${SHELL_CACHE}:${version}`)};
const FILES = ${JSON.stringify(files)};
const SHELL = ['/', ${JSON.stringify(MANIFEST_PATH)}, ${JSON.stringify(ICON_PATH)}];
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll([...SHELL, ...FILES])).then(() => self.skipWaiting()),
  );
});
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key.startsWith(${JSON.stringify(`${SHELL_CACHE}:`)}) && key !== CACHE)
          .map((key) => caches.delete(key)),
      ),
    ).then(() => self.clients.claim()),
  );
});
const fresh = async (request, fallback) => {
  const cache = await caches.open(CACHE);
  try {
    const response = await fetch(request);
    if (response.ok) await cache.put(fallback ?? request, response.clone());
    return response;
  } catch (error) {
    const kept = await cache.match(fallback ?? request);
    if (kept) return kept;
    throw error;
  }
};
const kept = async (request) => {
  const cache = await caches.open(CACHE);
  const found = await cache.match(request);
  if (found) return found;
  const response = await fetch(request);
  if (response.ok) await cache.put(request, response.clone());
  return response;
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
  if (url.pathname.startsWith('/assets/')) {
    event.respondWith(kept(request));
    return;
  }
  if (SHELL.includes(url.pathname)) event.respondWith(fresh(request));
});
`;
};
