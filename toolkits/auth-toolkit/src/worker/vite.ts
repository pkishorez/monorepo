import { fileURLToPath } from 'node:url';
import { cloudflare, start } from '@kestack/kabuki/start/vite';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import {
  defaultClientConditions,
  defaultServerConditions,
  type Plugin,
  type PluginOption,
} from 'vite';

/*
 * The Auth Worker's pages, a Kabuki Start app, as Vite plugins. The build
 * (vite.app.config.ts) bundles them into the `worker` door's `dist`. In this
 * monorepo's development, a deployment's own Vite serves them from `src`, so
 * nothing is built first: `Cloudflare.Website.Vite` with `main` at a Worker
 * that calls `authWorker` from `@kestack/auth-toolkit/worker`, which the
 * `@kestack/source` condition below resolves to `./worker.ts`.
 */

const here = (file: string) => fileURLToPath(new URL(file, import.meta.url));

/** Under `vite dev`, every workspace package is read from its `src`. */
const source: Plugin = {
  name: '@kestack/auth-toolkit:source',
  enforce: 'post',
  configEnvironment: (name, options, { command }) => {
    if (command !== 'serve') return;
    const defaults =
      name === 'client' ? defaultClientConditions : defaultServerConditions;
    return {
      resolve: {
        conditions:
          options.resolve?.conditions === undefined
            ? ['@kestack/source', ...defaults]
            : ['@kestack/source'],
      },
    };
  },
};

/** The pages' plugins: Tailwind, React and Kabuki Start on Cloudflare. */
export const pages = (): PluginOption[] => [
  tailwindcss(),
  react(),
  // Kabuki is typed against its own copy of Vite's types.
  start({
    platform: cloudflare(),
    app: here('./app'),
    loaders: here('./pages/loaders.server'),
  }) as unknown as PluginOption,
  source,
];
