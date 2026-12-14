import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import type { Plugin, UserConfig } from 'vite';

const BROWSER_CONDITIONS = ['@kestack/source', 'browser', 'import', 'default'];

export const pluginVite = (): UserConfig => ({
  plugins: [react(), tailwindcss()],
  resolve: { conditions: BROWSER_CONDITIONS },
});

const SQLITE = '@sqlite.org/sqlite-wasm';

const PROMISER_WORKER =
  /new Worker\(\s*new URL\(\s*["']sqlite3-worker1\.mjs["']\s*,\s*import\.meta\.url\s*\)\s*,\s*\{\s*type:\s*["']module["']\s*\}\s*\)/g;

const NO_PROMISER =
  '(() => { throw new Error("sqlite3Worker1Promiser runs no worker in a Connect Plugin") })()';

export const oneFile = (): Plugin => ({
  name: 'connect-plugin-one-file',
  enforce: 'pre',
  transform: (code, id) =>
    id.includes(SQLITE) && code.includes('sqlite3-worker1.mjs')
      ? { code: code.replace(PROMISER_WORKER, NO_PROMISER), map: null }
      : null,
});
