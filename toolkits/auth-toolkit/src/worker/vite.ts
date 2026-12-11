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

const here = (file: string) => fileURLToPath(new URL(file, import.meta.url));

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
  start({
    platform: cloudflare(),
    app: here('./app'),
    loaders: here('./pages/loaders.server'),
  }) as unknown as PluginOption,
  source,
];
