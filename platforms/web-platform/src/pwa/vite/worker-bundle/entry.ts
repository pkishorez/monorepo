import { existsSync } from 'node:fs';
import { resolve } from 'node:path';

export const DEFAULT_ENTRY_ID = 'virtual:web-platform/pwa/default-entry';

/**
 * The built-in entry: imports each plugin's default export, then starts the
 * worker with them, in the order given.
 */
export const defaultEntrySource = (plugins: ReadonlyArray<string>): string => {
  const imports = plugins.map(
    (specifier, index) =>
      `import plugin${index} from ${JSON.stringify(specifier)};\n`,
  );
  const names = plugins.map((_, index) => `plugin${index}`).join(', ');
  return `import { runServiceWorker } from '@kestack/web-platform/pwa/worker';
${imports.join('')}runServiceWorker({ plugins: [${names}] });
`;
};

const APP_ENTRY = 'src/sw.ts';

/**
 * The worker entry: the `worker` option, else the app's `src/sw.ts`, else the
 * built-in entry. A configured entry that does not exist is an error, and so
 * are `plugins` (given, or a plugin package's worker half) beside an entry of
 * the app's own, which starts its plugins itself.
 */
export const resolveWorkerEntry = (
  root: string,
  worker: string | null,
  plugins: ReadonlyArray<string>,
): string => {
  const entry = appEntry(root, worker);
  if (entry !== null && plugins.length > 0) {
    throw new Error(
      `web-platform/pwa: \`plugins\` is for the built-in worker entry, but this app has its own: ${entry}. Pass them there instead: runServiceWorker({ plugins: [...] }). The app's plugins, its plugin packages' worker halves among them: ${plugins.join(', ')}.`,
    );
  }
  return entry ?? DEFAULT_ENTRY_ID;
};

const appEntry = (root: string, worker: string | null): string | null => {
  if (worker !== null) {
    const path = resolve(root, worker);
    if (!existsSync(path)) {
      throw new Error(`web-platform/pwa: worker entry not found: ${path}`);
    }
    return path;
  }
  const app = resolve(root, APP_ENTRY);
  return existsSync(app) ? app : null;
};
