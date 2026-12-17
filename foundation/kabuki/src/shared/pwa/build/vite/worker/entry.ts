import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { CACHE_PREFIX, FORMER_CACHE_PREFIX, PAGES_CACHE } from '../../index.ts';

export const DEFAULT_ENTRY_ID = 'virtual:kabuki/pwa/default-entry';

export const defaultEntrySource = (plugins: ReadonlyArray<string>): string => {
  const imports = plugins.map(
    (specifier, index) =>
      `import plugin${index} from ${JSON.stringify(specifier)};\n`,
  );
  const names = plugins.map((_, index) => `plugin${index}`).join(', ');
  return `import { runServiceWorker } from '@kestack/kabuki/pwa/worker';
${imports.join('')}runServiceWorker({ plugins: [${names}] });
`;
};

const APP_ENTRY = 'src/sw.ts';

export const resolveWorkerEntry = (
  root: string,
  worker: string | null,
  plugins: ReadonlyArray<string>,
): string => {
  const entry = appEntry(root, worker);
  if (entry !== null && plugins.length > 0) {
    throw new Error(
      `kabuki/pwa: \`plugins\` is for the built-in worker entry, but this app has its own: ${entry}. Pass them there instead: runServiceWorker({ plugins: [...] }). The app's plugins, its plugin packages' worker halves among them: ${plugins.join(', ')}.`,
    );
  }
  return entry ?? DEFAULT_ENTRY_ID;
};

const appEntry = (root: string, worker: string | null): string | null => {
  if (worker !== null) {
    const path = resolve(root, worker);
    if (!existsSync(path)) {
      throw new Error(`kabuki/pwa: worker entry not found: ${path}`);
    }
    return path;
  }
  const app = resolve(root, APP_ENTRY);
  return existsSync(app) ? app : null;
};

export const killSwitchSource = (): string => `// web-platform Kill Switch
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(
      names
        .filter((name) => ${JSON.stringify([CACHE_PREFIX, FORMER_CACHE_PREFIX, PAGES_CACHE])}.some((prefix) => name.startsWith(prefix)))
        .map((name) => caches.delete(name)),
    );
    await self.registration.unregister();
    const tabs = await self.clients.matchAll({ type: 'window' });
    await Promise.all(tabs.map((tab) => tab.navigate(tab.url).catch(() => undefined)));
  })());
});
`;
