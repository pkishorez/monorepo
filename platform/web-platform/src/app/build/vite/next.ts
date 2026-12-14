import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { start } from '@kestack/kabuki/next/start/vite';
import type { StartOptions } from '@kestack/kabuki/next/start/types';
import type { Plugin } from 'vite';
import { pluginHalves } from '../../../native/plugins/node/index.ts';
import { devtools, noFakes, server, source } from './vite.ts';

type PwaOptions = Exclude<StartOptions['pwa'], false | undefined>;

export interface AppOptions extends Omit<
  StartOptions,
  'pwa' | 'workerPlugins'
> {
  /** The app's name, as the manifest and the Install Prompt give it. */
  readonly name: string;
  /** The rest of the PWA's options, or `false` for no PWA. */
  readonly pwa?: Omit<PwaOptions, 'name'> | false;
  /** React's plugin's options, such as `include` for MDX. */
  readonly react?: Parameters<typeof react>[0];
  /** The DevTools Server a Kabuki Session reaches at `/__devtools/kabuki/connect` under `vite dev`, `http://127.0.0.1:14400` by default; `false` for none. */
  readonly devtools?: string | false;
}

/**
 * Every Vite plugin a kestack app needs, on the next Start: `plugins: [app({ name })]`.
 *
 * Tailwind, React and Start, whose PWA gets the worker halves of the
 * app's Shell Plugins; `cdn: cloudflare()` draws pages on the CDN.
 */
export const app = ({
  name,
  pwa: pwaOptions = {},
  react: reactOptions,
  devtools: devtoolsTarget = 'http://127.0.0.1:14400',
  ...startOptions
}: AppOptions): Plugin[] => {
  const plugins: Array<unknown> = [];
  plugins.push(tailwindcss(), react(reactOptions));
  plugins.push(
    start({
      ...startOptions,
      pwa: pwaOptions === false ? false : { ...pwaOptions, name },
      workerPlugins: (root) => pluginHalves(root, 'worker'),
    }),
  );
  plugins.push(server, source, noFakes);
  if (devtoolsTarget !== false) plugins.push(devtools(devtoolsTarget));
  return plugins.flat() as Plugin[];
};
