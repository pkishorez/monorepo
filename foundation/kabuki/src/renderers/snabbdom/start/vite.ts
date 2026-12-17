import { startWith } from '../../../shared/start/vite/index.ts';

export { cloudflare } from '../../../shared/start/vite/index.ts';

const MODULES = ['attributes', 'class', 'dataset', 'eventlisteners', 'props'];

/**
 * Start's Vite plugin, for an app Snabbdom draws:
 * `plugins: [start({ pwa, cdn, site })]`.
 *
 * In `vite dev` every page is the App Shell, drawn in the browser. `vite
 * build` writes the Shell, every static page with its Static Data, the
 * sitemap, then the PWA, before a host's Worker builds.
 */
export const start = startWith({
  client: '@kestack/kabuki/snabbdom/start',
  server: '@kestack/kabuki/snabbdom/start/server',
  prebundle: [
    ...['init', 'h', 'vnode'].map((name) => `snabbdom/build/${name}.js`),
    ...MODULES.map((name) => `snabbdom/build/modules/${name}.js`),
  ],
});
